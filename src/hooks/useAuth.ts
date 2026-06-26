"use client";

import { useEffect, useState, useCallback } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase";
import { loadTasksAfterMigration } from "@/lib/data/migrate";
import { fetchProfile, profileToPrefs } from "@/lib/data/pomodoro";
import { useTaskStore } from "@/stores/task-store";
import { usePomodoroStore } from "@/stores/pomodoro-store";
import { isGuestUser } from "@/lib/data/constants";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const setUserId = useTaskStore((s) => s.setUserId);
  const loadTasks = useTaskStore((s) => s.loadTasks);
  const loadPomodoroPrefs = usePomodoroStore((s) => s.loadPrefs);

  const handleSession = useCallback(
    async (sessionUser: User | null) => {
      setUser(sessionUser);
      const userId = sessionUser?.id ?? null;
      setUserId(userId);

      if (userId) {
        try {
          await loadTasksAfterMigration(userId);
          await loadTasks();
          const profile = await fetchProfile(userId);
          if (profile) {
            loadPomodoroPrefs(profileToPrefs(profile), userId);
          }
        } catch (err) {
          console.error("Error loading user data:", err);
        }
      } else {
        await loadTasks();
        loadPomodoroPrefs(null, null);
      }
    },
    [setUserId, loadTasks, loadPomodoroPrefs],
  );

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getSession().then(({ data: { session } }) => {
      handleSession(session?.user ?? null).finally(() => setLoading(false));
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "SIGNED_OUT") {
        await handleSession(session?.user ?? null);
      }
    });

    return () => subscription.unsubscribe();
  }, [handleSession]);

  const signIn = async (email: string, password: string) => {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signUp = async (email: string, password: string, displayName?: string) => {
    const supabase = createClient();
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName },
      },
    });
    if (error) throw error;
  };

  const signOut = async () => {
    const supabase = createClient();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setUserId(null);
    await loadTasks();
    loadPomodoroPrefs(null, null);
  };

  return {
    user,
    loading,
    isGuest: isGuestUser(user?.id),
    signIn,
    signUp,
    signOut,
  };
}
