import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Task, UrgencyLevel, EnergyLevel } from "@/lib/types";
import { isGuestUser } from "@/lib/data/constants";
import {
  fetchTasks,
  createTaskRemote,
  updateTaskRemote,
  deleteTaskRemote,
  buildGuestTask,
} from "@/lib/data/tasks";

interface TaskState {
  tasks: Task[];
  userId: string | null;
  loading: boolean;
  error: string | null;
  filter: {
    urgency: UrgencyLevel | "all";
    completed: "all" | "pending" | "done";
    category: string | "all";
  };

  setUserId: (userId: string | null) => void;
  setTasks: (tasks: Task[]) => void;
  setFilter: (filter: Partial<TaskState["filter"]>) => void;
  loadTasks: () => Promise<void>;
  createTask: (data: Partial<Task> & { title: string }) => Promise<Task>;
  updateTask: (id: string, data: Partial<Task>) => Promise<void>;
  removeTask: (id: string) => Promise<void>;
  toggleComplete: (id: string) => Promise<void>;
  // Legacy sync aliases for AIChat compatibility
  addTask: (task: Task) => void;
}

export const useTaskStore = create<TaskState>()(
  persist(
    (set, get) => ({
      tasks: [],
      userId: null,
      loading: false,
      error: null,
      filter: { urgency: "all", completed: "pending", category: "all" },

      setUserId: (userId) => set({ userId }),

      setTasks: (tasks) => set({ tasks }),

      setFilter: (filter) => set((s) => ({ filter: { ...s.filter, ...filter } })),

      loadTasks: async () => {
        const { userId } = get();
        set({ loading: true, error: null });
        try {
          if (isGuestUser(userId)) {
            set({ loading: false });
          } else {
            const tasks = await fetchTasks(userId!);
            set({ tasks, loading: false });
          }
        } catch (err) {
          set({
            error: err instanceof Error ? err.message : "Error al cargar tareas",
            loading: false,
          });
        }
      },

      createTask: async (data) => {
        const { userId, tasks } = get();
        set({ error: null });

        if (isGuestUser(userId)) {
          const task = buildGuestTask(data);
          set({ tasks: [task, ...tasks] });
          return task;
        }

        const task = await createTaskRemote(userId!, {
          user_id: userId!,
          title: data.title,
          description: data.description ?? null,
          urgency: data.urgency ?? "medium",
          energy: data.energy ?? "medium",
          category: data.category ?? null,
          completed: data.completed ?? false,
          due_date: data.due_date ?? null,
          position: data.position ?? 0,
        });
        set({ tasks: [task, ...tasks] });
        return task;
      },

      updateTask: async (id, data) => {
        const { userId, tasks } = get();
        set({ error: null });

        const optimistic = tasks.map((t) =>
          t.id === id ? { ...t, ...data, updated_at: new Date().toISOString() } : t,
        );
        set({ tasks: optimistic });

        try {
          if (!isGuestUser(userId)) {
            const updated = await updateTaskRemote(userId!, id, data);
            set({
              tasks: tasks.map((t) => (t.id === id ? updated : t)),
            });
          }
        } catch (err) {
          set({
            tasks,
            error: err instanceof Error ? err.message : "Error al actualizar",
          });
        }
      },

      removeTask: async (id) => {
        const { userId, tasks } = get();
        set({ error: null });
        const previous = tasks;
        const filtered = tasks.filter((t) => t.id !== id);
        set({ tasks: filtered });

        try {
          if (!isGuestUser(userId)) {
            await deleteTaskRemote(userId!, id);
          }
        } catch (err) {
          set({
            tasks: previous,
            error: err instanceof Error ? err.message : "Error al eliminar",
          });
        }
      },

      toggleComplete: async (id) => {
        const task = get().tasks.find((t) => t.id === id);
        if (!task) return;
        await get().updateTask(id, { completed: !task.completed });
      },

      addTask: (task) => {
        set((s) => ({ tasks: [task, ...s.tasks] }));
      },
    }),
    {
      name: "zendo-task-store",
      partialize: (state) =>
        isGuestUser(state.userId)
          ? { tasks: state.tasks, filter: state.filter }
          : { filter: state.filter },
    },
  ),
);
