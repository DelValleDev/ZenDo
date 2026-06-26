import { createClient } from "@/lib/supabase";
import type { PomodoroLog, PomodoroType, Profile } from "@/lib/types";
import { POMODORO_STORAGE_KEY } from "./constants";

export interface PomodoroPrefs {
  durations: { work: number; short_break: number; long_break: number };
  totalRounds: number;
  soundVolume: number;
  modeSounds: {
    work: string | null;
    short_break: string | null;
    long_break: string | null;
  };
  lofiStationIndex: number;
}

export const DEFAULT_POMODORO_PREFS: PomodoroPrefs = {
  durations: { work: 25, short_break: 5, long_break: 15 },
  totalRounds: 4,
  soundVolume: 0.5,
  modeSounds: { work: null, short_break: null, long_break: null },
  lofiStationIndex: 0,
};

export function getGuestPomodoroPrefs(): PomodoroPrefs {
  if (typeof window === "undefined") return DEFAULT_POMODORO_PREFS;
  try {
    const raw = localStorage.getItem(POMODORO_STORAGE_KEY);
    return raw ? { ...DEFAULT_POMODORO_PREFS, ...JSON.parse(raw) } : DEFAULT_POMODORO_PREFS;
  } catch {
    return DEFAULT_POMODORO_PREFS;
  }
}

export function saveGuestPomodoroPrefs(prefs: Partial<PomodoroPrefs>): void {
  if (typeof window === "undefined") return;
  const current = getGuestPomodoroPrefs();
  localStorage.setItem(POMODORO_STORAGE_KEY, JSON.stringify({ ...current, ...prefs }));
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) return null;
  return data as Profile;
}

export async function updateProfilePomodoroPrefs(
  userId: string,
  prefs: {
    pomodoro_work_min?: number;
    pomodoro_short_break_min?: number;
    pomodoro_long_break_min?: number;
    pomodoro_rounds?: number;
  },
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ ...prefs, updated_at: new Date().toISOString() })
    .eq("id", userId);

  if (error) throw new Error(error.message);
}

export function profileToPrefs(profile: Profile): PomodoroPrefs {
  return {
    durations: {
      work: profile.pomodoro_work_min,
      short_break: profile.pomodoro_short_break_min,
      long_break: profile.pomodoro_long_break_min,
    },
    totalRounds: profile.pomodoro_rounds,
    soundVolume: 0.5,
    modeSounds: { work: null, short_break: null, long_break: null },
    lofiStationIndex: 0,
  };
}

export async function logPomodoroSession(
  userId: string,
  type: PomodoroType,
  durationSeconds: number,
  taskId?: string | null,
): Promise<PomodoroLog | null> {
  const supabase = createClient();
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("pomodoro_logs")
    .insert({
      user_id: userId,
      type,
      duration_seconds: durationSeconds,
      task_id: taskId ?? null,
      completed_at: now,
    })
    .select()
    .single();

  if (error) {
    console.error("Error logging pomodoro:", error.message);
    return null;
  }
  return data as PomodoroLog;
}

export async function fetchPomodoroStats(userId: string): Promise<{
  today: number;
  week: number;
}> {
  const supabase = createClient();
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  const { data, error } = await supabase
    .from("pomodoro_logs")
    .select("id, type, completed_at")
    .eq("user_id", userId)
    .eq("type", "work")
    .gte("completed_at", startOfWeek.toISOString());

  if (error || !data) return { today: 0, week: 0 };

  const today = data.filter(
    (l) => l.completed_at && l.completed_at >= startOfDay,
  ).length;
  return { today, week: data.length };
}
