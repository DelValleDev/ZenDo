// ============================================================
// Database types matching supabase/schema.sql
// ============================================================

export type UrgencyLevel = "low" | "medium" | "high";
export type EnergyLevel = "low" | "medium" | "high";
export type PomodoroType = "work" | "short_break" | "long_break";

export interface Profile {
  id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  pomodoro_work_min: number;
  pomodoro_short_break_min: number;
  pomodoro_long_break_min: number;
  pomodoro_rounds: number;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  urgency: UrgencyLevel;
  energy: EnergyLevel;
  category: string | null;
  completed: boolean;
  due_date: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface PomodoroLog {
  id: string;
  user_id: string;
  type: PomodoroType;
  duration_seconds: number;
  task_id: string | null;
  started_at: string;
  completed_at: string | null;
}

// Supabase generated-style Database type
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, "created_at" | "updated_at">;
        Update: Partial<Omit<Profile, "id" | "created_at">>;
        Relationships: [];
      };
      tasks: {
        Row: Task;
        Insert: Omit<Task, "id" | "created_at" | "updated_at"> & { id?: string };
        Update: Partial<Omit<Task, "id" | "user_id" | "created_at">>;
        Relationships: [];
      };
      pomodoro_logs: {
        Row: PomodoroLog;
        Insert: Omit<PomodoroLog, "id" | "started_at"> & { started_at?: string };
        Update: Partial<Omit<PomodoroLog, "id" | "user_id">>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: {
      urgency_level: UrgencyLevel;
      energy_level: EnergyLevel;
      pomodoro_type: PomodoroType;
    };
    CompositeTypes: { [_ in never]: never };
  };
}

// ============================================================
// AI Action types for /api/zendo-ai
// ============================================================

export interface TaskSummary {
  id: string;
  title: string;
  urgency: UrgencyLevel;
  completed: boolean;
}

export type ZendoAction =
  | {
      type: "create_task";
      payload: {
        title: string;
        urgency?: UrgencyLevel;
        energy?: EnergyLevel;
        category?: string;
        due_date?: string;
      };
    }
  | { type: "complete_task"; payload: { task_id: string } }
  | { type: "delete_task"; payload: { task_id: string } }
  | {
      type: "start_pomodoro";
      payload: { duration_min: number; type: PomodoroType };
    }
  | { type: "stop_pomodoro"; payload: Record<string, never> }
  | { type: "reply"; payload: { message: string } };

export interface ZendoAIResponse {
  message: string;
  actions: ZendoAction[];
}

// ============================================================
// Sound / Ambient types
// ============================================================
export type AmbientSound =
  | "rain"
  | "white_noise"
  | "brown_noise"
  | "grey_noise"
  | "lofi";

export interface SoundConfig {
  [key: string]: {
    label: string;
    icon: string;
    src: string;
  };
}
