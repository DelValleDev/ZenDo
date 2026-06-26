import { createTaskRemote } from "./tasks";
import { MIGRATED_FLAG_KEY } from "./constants";
import type { Task } from "@/lib/types";

const PERSIST_KEY = "zendo-task-store";

function getPersistedGuestTasks(): Task[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PERSIST_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    return data?.state?.tasks ?? [];
  } catch {
    return [];
  }
}

export async function migrateGuestData(userId: string): Promise<void> {
  if (typeof window === "undefined") return;

  const migratedFor = localStorage.getItem(MIGRATED_FLAG_KEY);
  if (migratedFor === userId) return;

  const guestTasks = getPersistedGuestTasks();
  if (guestTasks.length === 0) {
    localStorage.setItem(MIGRATED_FLAG_KEY, userId);
    return;
  }

  const { createClient } = await import("@/lib/supabase");
  const supabase = createClient();
  const { data: existing } = await supabase
    .from("tasks")
    .select("title, created_at")
    .eq("user_id", userId);

  const existingRows = (existing ?? []) as { title: string; created_at: string }[];
  const existingKeys = new Set(
    existingRows.map((t) => `${t.title}::${t.created_at}`),
  );

  for (const task of guestTasks) {
    const key = `${task.title}::${task.created_at}`;
    if (existingKeys.has(key)) continue;

    try {
      await createTaskRemote(userId, {
        id: task.id,
        user_id: userId,
        title: task.title,
        description: task.description,
        urgency: task.urgency,
        energy: task.energy,
        category: task.category,
        completed: task.completed,
        due_date: task.due_date,
        position: task.position,
      });
      existingKeys.add(key);
    } catch (err) {
      console.error("Error migrating task:", err);
    }
  }

  localStorage.setItem(MIGRATED_FLAG_KEY, userId);
  localStorage.removeItem(PERSIST_KEY);
}

export async function loadTasksAfterMigration(userId: string) {
  await migrateGuestData(userId);
  const { fetchTasks } = await import("./tasks");
  return fetchTasks(userId);
}
