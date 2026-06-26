import { createClient } from "@/lib/supabase";
import type { Task } from "@/lib/types";
import { v4 as uuidv4 } from "uuid";
import { GUEST_USER_ID, TASKS_STORAGE_KEY } from "./constants";

export function getGuestTasks(): Task[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(TASKS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Task[]) : [];
  } catch {
    return [];
  }
}

export function saveGuestTasks(tasks: Task[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
}

export async function fetchTasks(userId: string): Promise<Task[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("user_id", userId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as Task[];
}

export async function createTaskRemote(
  userId: string,
  task: Omit<Task, "id" | "created_at" | "updated_at"> & { id?: string },
): Promise<Task> {
  const supabase = createClient();
  const now = new Date().toISOString();
  const row = {
    id: task.id ?? uuidv4(),
    user_id: userId,
    title: task.title,
    description: task.description,
    urgency: task.urgency,
    energy: task.energy,
    category: task.category,
    completed: task.completed,
    due_date: task.due_date,
    position: task.position,
    created_at: now,
    updated_at: now,
  };

  const { data, error } = await supabase.from("tasks").insert(row).select().single();
  if (error) throw new Error(error.message);
  return data as Task;
}

export async function updateTaskRemote(
  userId: string,
  id: string,
  updates: Partial<Task>,
): Promise<Task> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("tasks")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as Task;
}

export async function deleteTaskRemote(userId: string, id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("tasks").delete().eq("id", id).eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export function buildGuestTask(
  data: Partial<Task> & { title: string },
): Task {
  const now = new Date().toISOString();
  return {
    id: data.id ?? uuidv4(),
    user_id: GUEST_USER_ID,
    title: data.title,
    description: data.description ?? null,
    urgency: data.urgency ?? "medium",
    energy: data.energy ?? "medium",
    category: data.category ?? null,
    completed: data.completed ?? false,
    due_date: data.due_date ?? null,
    position: data.position ?? 0,
    created_at: data.created_at ?? now,
    updated_at: now,
  };
}
