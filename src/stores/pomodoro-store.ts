import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { PomodoroType, AmbientSound } from "@/lib/types";
import { isGuestUser } from "@/lib/data/constants";
import {
  getGuestPomodoroPrefs,
  saveGuestPomodoroPrefs,
  updateProfilePomodoroPrefs,
  type PomodoroPrefs,
} from "@/lib/data/pomodoro";

interface PomodoroState {
  mode: PomodoroType;
  timeLeft: number;
  isRunning: boolean;
  round: number;
  totalRounds: number;
  durations: { work: number; short_break: number; long_break: number };
  userId: string | null;

  activeSound: AmbientSound | null;
  soundVolume: number;
  lofiStationIndex: number;
  modeSounds: {
    work: AmbientSound | null;
    short_break: AmbientSound | null;
    long_break: AmbientSound | null;
  };

  onCycleComplete: ((completedMode: PomodoroType, durationSeconds: number) => void) | null;

  setMode: (mode: PomodoroType) => void;
  start: () => void;
  pause: () => void;
  reset: () => void;
  tick: () => void;
  skipToNext: () => void;
  setDurations: (d: Partial<PomodoroState["durations"]>) => void;
  setActiveSound: (sound: AmbientSound | null) => void;
  setSoundVolume: (v: number) => void;
  setLofiStation: (idx: number) => void;
  setModeSound: (mode: PomodoroType, sound: AmbientSound | null) => void;
  setOnCycleComplete: (
    cb: ((completedMode: PomodoroType, durationSeconds: number) => void) | null,
  ) => void;
  loadPrefs: (prefs: PomodoroPrefs | null, userId: string | null) => void;
  syncPrefsToProfile: () => Promise<void>;
}

function getNextMode(
  current: PomodoroType,
  round: number,
  totalRounds: number,
): { mode: PomodoroType; round: number } {
  if (current === "work") {
    if (round >= totalRounds) {
      return { mode: "long_break", round };
    }
    return { mode: "short_break", round };
  }
  if (current === "long_break") {
    return { mode: "work", round: 1 };
  }
  return { mode: "work", round: round + 1 };
}

function persistGuestPrefs(state: PomodoroState) {
  if (!isGuestUser(state.userId)) return;
  saveGuestPomodoroPrefs({
    durations: state.durations,
    totalRounds: state.totalRounds,
    soundVolume: state.soundVolume,
    modeSounds: state.modeSounds,
    lofiStationIndex: state.lofiStationIndex,
  });
}

function handleCycleEnd(get: () => PomodoroState, set: (partial: Partial<PomodoroState>) => void) {
  const { mode, round, totalRounds, durations, modeSounds, onCycleComplete } = get();
  const completedDuration = durations[mode] * 60;
  onCycleComplete?.(mode, completedDuration);

  const next = getNextMode(mode, round, totalRounds);
  set({
    mode: next.mode,
    round: next.round,
    timeLeft: durations[next.mode] * 60,
    isRunning: false,
    activeSound: modeSounds[next.mode],
  });
}

export const usePomodoroStore = create<PomodoroState>()(
  persist(
    (set, get) => ({
      mode: "work",
      timeLeft: 25 * 60,
      isRunning: false,
      round: 1,
      totalRounds: 4,
      durations: { work: 25, short_break: 5, long_break: 15 },
      userId: null,
      onCycleComplete: null,

      activeSound: null,
      soundVolume: 0.5,
      lofiStationIndex: 0,
      modeSounds: { work: null, short_break: null, long_break: null },

      setOnCycleComplete: (cb) => set({ onCycleComplete: cb }),

      loadPrefs: (prefs, userId) => {
        set({ userId });
        if (prefs) {
          set({
            durations: prefs.durations,
            totalRounds: prefs.totalRounds,
            soundVolume: prefs.soundVolume,
            modeSounds: prefs.modeSounds as PomodoroState["modeSounds"],
            lofiStationIndex: prefs.lofiStationIndex,
            timeLeft: prefs.durations[get().mode] * 60,
          });
        } else if (isGuestUser(userId)) {
          const guest = getGuestPomodoroPrefs();
          set({
            durations: guest.durations,
            totalRounds: guest.totalRounds,
            soundVolume: guest.soundVolume,
            modeSounds: guest.modeSounds as PomodoroState["modeSounds"],
            lofiStationIndex: guest.lofiStationIndex,
            timeLeft: guest.durations[get().mode] * 60,
          });
        }
      },

      syncPrefsToProfile: async () => {
        const { userId, durations, totalRounds } = get();
        if (isGuestUser(userId)) return;
        await updateProfilePomodoroPrefs(userId!, {
          pomodoro_work_min: durations.work,
          pomodoro_short_break_min: durations.short_break,
          pomodoro_long_break_min: durations.long_break,
          pomodoro_rounds: totalRounds,
        });
      },

      setMode: (mode) => {
        const { durations, modeSounds } = get();
        set({
          mode,
          timeLeft: durations[mode] * 60,
          isRunning: false,
          activeSound: modeSounds[mode],
        });
      },

      start: () => set({ isRunning: true }),
      pause: () => set({ isRunning: false }),

      reset: () => {
        const { mode, durations } = get();
        set({ timeLeft: durations[mode] * 60, isRunning: false });
      },

      tick: () => {
        const { timeLeft, isRunning } = get();
        if (!isRunning || timeLeft <= 0) return;
        if (timeLeft === 1) {
          handleCycleEnd(get, set);
          persistGuestPrefs(get());
          return;
        }
        set({ timeLeft: timeLeft - 1 });
      },

      skipToNext: () => {
        handleCycleEnd(get, set);
        persistGuestPrefs(get());
      },

      setDurations: (d) => {
        const { durations, mode, userId } = get();
        const merged = { ...durations, ...d };
        set({ durations: merged, timeLeft: merged[mode] * 60 });
        persistGuestPrefs({ ...get(), durations: merged });
        if (!isGuestUser(userId)) {
          get().syncPrefsToProfile().catch(console.error);
        }
      },

      setActiveSound: (sound) => set({ activeSound: sound }),

      setSoundVolume: (v) => {
        set({ soundVolume: v });
        persistGuestPrefs(get());
      },

      setLofiStation: (idx) => {
        set({ lofiStationIndex: idx });
        persistGuestPrefs(get());
      },

      setModeSound: (mode, sound) => {
        set((s) => ({
          modeSounds: { ...s.modeSounds, [mode]: sound },
          ...(s.mode === mode ? { activeSound: sound } : {}),
        }));
        persistGuestPrefs(get());
      },
    }),
    {
      name: "zendo-pomodoro-store",
      partialize: (state) =>
        isGuestUser(state.userId)
          ? {
              durations: state.durations,
              totalRounds: state.totalRounds,
              soundVolume: state.soundVolume,
              modeSounds: state.modeSounds,
              lofiStationIndex: state.lofiStationIndex,
            }
          : {},
    },
  ),
);
