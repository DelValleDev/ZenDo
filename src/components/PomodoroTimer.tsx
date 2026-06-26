"use client";

import { useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
  CloudRain,
  Radio,
  Settings,
  Coffee,
  Brain,
  Sunset,
  Bell,
} from "lucide-react";
import { usePomodoroStore } from "@/stores/pomodoro-store";
import { AMBIENT_SOUNDS, LOFI_STREAMS } from "@/lib/constants";
import type { AmbientSound, PomodoroType } from "@/lib/types";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { logPomodoroSession } from "@/lib/data/pomodoro";

// ─── Helpers ─────────────────────────────────────────────
function pad(n: number) {
  return n.toString().padStart(2, "0");
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${pad(m)}:${pad(s)}`;
}

const MODE_LABELS: Record<PomodoroType, string> = {
  work: "Trabajo",
  short_break: "Descanso corto",
  long_break: "Descanso largo",
};

function sendNotification(title: string, body: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission === "granted") {
    new Notification(title, { body, icon: "/icon" });
  }
}

function requestNotificationPermission() {
  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
    Notification.requestPermission().catch(() => {});
  }
}
const MODE_META: Record<PomodoroType, { label: string; icon: React.ElementType; gradient: string; ring: string }> = {
  work: {
    label: "Trabajo",
    icon: Brain,
    gradient: "from-teal-400 to-emerald-500",
    ring: "stroke-teal-400",
  },
  short_break: {
    label: "Descanso Corto",
    icon: Coffee,
    gradient: "from-amber-400 to-orange-400",
    ring: "stroke-amber-400",
  },
  long_break: {
    label: "Descanso Largo",
    icon: Sunset,
    gradient: "from-violet-400 to-purple-500",
    ring: "stroke-violet-400",
  },
};

const SOUND_LABELS: Record<AmbientSound, { label: string; icon: React.ElementType }> = {
  rain: { label: "Lluvia", icon: CloudRain },
  white_noise: { label: "Blanco", icon: Volume2 },
  brown_noise: { label: "Negro", icon: Volume2 },
  grey_noise: { label: "Gris", icon: Volume2 },
  lofi: { label: "Lofi", icon: Radio },
};

// ─── Sound Player Hook ──────────────────────────────────
function useSoundPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const { activeSound, soundVolume, lofiStationIndex } = usePomodoroStore();

  useEffect(() => {
    // Clean up previous
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }

    if (!activeSound) return;

    let src: string;
    if (activeSound === "lofi") {
      src = LOFI_STREAMS[lofiStationIndex]?.src ?? LOFI_STREAMS[0].src;
    } else {
      src = AMBIENT_SOUNDS[activeSound]?.src ?? "";
    }

    if (!src) return;

    const audio = new Audio(src);
    audio.loop = activeSound !== "lofi"; // streams don't need loop
    audio.volume = soundVolume;
    audio.play().catch(() => {});
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = "";
    };
  }, [activeSound, lofiStationIndex]);

  // Volume changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = soundVolume;
    }
  }, [soundVolume]);
}

// ─── Circular Progress ──────────────────────────────────
function CircularProgress({
  progress,
  mode,
  children,
}: {
  progress: number;
  mode: PomodoroType;
  children: React.ReactNode;
}) {
  const radius = 120;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress);

  return (
    <div className="relative w-72 h-72 flex items-center justify-center">
      <svg className="absolute w-full h-full -rotate-90" viewBox="0 0 260 260">
        <circle cx="130" cy="130" r={radius} fill="none" strokeWidth="6" className="stroke-gray-100" />
        <motion.circle
          cx="130"
          cy="130"
          r={radius}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          className={MODE_META[mode].ring}
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        />
      </svg>
      <div className="relative z-10 flex flex-col items-center">{children}</div>
    </div>
  );
}

// ─── Sound Selector ─────────────────────────────────────
function SoundSelector() {
  const {
    mode,
    activeSound,
    soundVolume,
    lofiStationIndex,
    modeSounds,
    setModeSound,
    setSoundVolume,
    setLofiStation,
    setActiveSound,
  } = usePomodoroStore();

  const sounds: AmbientSound[] = ["rain", "white_noise", "brown_noise", "grey_noise", "lofi"];
  const currentModeSound = modeSounds[mode];

  return (
    <div className="w-full max-w-sm">
      <p className="text-xs text-gray-400 mb-2 text-center">
        Sonido para <span className="font-medium text-gray-500">{MODE_META[mode].label}</span>
      </p>

      {/* Sound buttons */}
      <div className="flex flex-wrap justify-center gap-2 mb-3">
        {sounds.map((s) => {
          const meta = SOUND_LABELS[s];
          const isActive = currentModeSound === s;
          return (
            <button
              key={s}
              onClick={() => setModeSound(mode, isActive ? null : s)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${
                isActive
                  ? "bg-teal-100 text-teal-700 shadow-sm ring-1 ring-teal-300"
                  : "bg-gray-50 text-gray-500 hover:bg-gray-100"
              }`}
            >
              <meta.icon className="w-3.5 h-3.5" />
              {meta.label}
            </button>
          );
        })}
      </div>

      {/* Lofi station picker */}
      {currentModeSound === "lofi" && (
        <div className="flex justify-center gap-1 mb-3">
          {LOFI_STREAMS.map((stream, idx) => (
            <button
              key={stream.label}
              onClick={() => setLofiStation(idx)}
              className={`px-2 py-1 rounded-lg text-xs transition-colors ${
                lofiStationIndex === idx
                  ? "bg-teal-600 text-white"
                  : "bg-gray-100 text-gray-500 hover:bg-gray-200"
              }`}
            >
              {stream.label}
            </button>
          ))}
        </div>
      )}

      {/* Volume */}
      <div className="flex items-center gap-2 justify-center">
        {soundVolume > 0 ? (
          <Volume2 className="w-4 h-4 text-gray-400" />
        ) : (
          <VolumeX className="w-4 h-4 text-gray-400" />
        )}
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={soundVolume}
          onChange={(e) => setSoundVolume(parseFloat(e.target.value))}
          className="w-32 accent-teal-500"
        />
      </div>
    </div>
  );
}

// ─── Settings Popover ───────────────────────────────────
function PomodoroSettings() {
  const [open, setOpen] = useState(false);
  const { durations, setDurations } = usePomodoroStore();

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
      >
        <Settings className="w-5 h-5" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute right-0 top-12 z-30 w-64 p-4 bg-white rounded-2xl shadow-xl border border-gray-100"
          >
            <p className="text-xs font-semibold text-gray-500 mb-3 uppercase tracking-wider">Duración (min)</p>
            <div className="space-y-3">
              {(["work", "short_break", "long_break"] as const).map((key) => (
                <label key={key} className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">{MODE_META[key].label}</span>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={durations[key]}
                    onChange={(e) => setDurations({ [key]: Math.max(1, parseInt(e.target.value) || 1) })}
                    className="w-16 text-center text-sm px-2 py-1 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-400"
                  />
                </label>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────
export default function PomodoroTimer() {
  const {
    mode,
    timeLeft,
    isRunning,
    round,
    totalRounds,
    durations,
    start,
    pause,
    reset,
    tick,
    skipToNext,
    setMode,
    setOnCycleComplete,
  } = usePomodoroStore();

  const { user } = useAuth();

  useEffect(() => {
    requestNotificationPermission();
  }, []);

  useEffect(() => {
    setOnCycleComplete((completedMode, durationSeconds) => {
      const label = MODE_LABELS[completedMode];
      sendNotification(
        `¡${label} completado!`,
        completedMode === "work"
          ? "Buen trabajo. Toma un descanso."
          : "Descanso terminado. ¡A por ello!",
      );

      if (user?.id) {
        logPomodoroSession(user.id, completedMode, durationSeconds).catch(console.error);
      }
    });
    return () => setOnCycleComplete(null);
  }, [user?.id, setOnCycleComplete]);

  useSoundPlayer();

  // Tick interval
  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [isRunning, tick]);

  const totalTime = durations[mode] * 60;
  const progress = totalTime > 0 ? (totalTime - timeLeft) / totalTime : 0;
  const meta = MODE_META[mode];
  const ModeIcon = meta.icon;

  return (
    <div className="theme-cafe flex flex-col items-center">
      {/* Mode tabs */}
      <div className="flex gap-1 mb-8 p-1 bg-gray-100/80 rounded-2xl">
        {(["work", "short_break", "long_break"] as const).map((m) => {
          const active = mode === m;
          const Icon = MODE_META[m].icon;
          return (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`relative flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                active ? "text-gray-800" : "text-gray-400 hover:text-gray-600"
              }`}
            >
              {active && (
                <motion.div
                  layoutId="pomo-tab"
                  className="absolute inset-0 bg-white rounded-xl shadow-sm"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <Icon className="relative z-10 w-4 h-4" />
              <span className="relative z-10 hidden sm:inline">{MODE_META[m].label}</span>
            </button>
          );
        })}
      </div>

      {/* Timer circle */}
      <CircularProgress progress={progress} mode={mode}>
        <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${meta.gradient} flex items-center justify-center mb-3`}>
          <ModeIcon className="w-6 h-6 text-white" />
        </div>
        <span className="text-5xl font-bold tracking-tight text-gray-800 tabular-nums">
          {formatTime(timeLeft)}
        </span>
        <span className="text-xs text-gray-400 mt-1">
          Ronda {round} / {totalRounds}
        </span>
      </CircularProgress>

      {/* Controls */}
      <div className="flex items-center gap-3 mt-8">
        <button
          onClick={reset}
          className="p-3 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
        >
          <RotateCcw className="w-5 h-5" />
        </button>

        <button
          onClick={isRunning ? pause : start}
          className={`w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-lg transition-all duration-200 hover:scale-105 active:scale-95 bg-gradient-to-br ${meta.gradient}`}
        >
          {isRunning ? <Pause className="w-7 h-7" /> : <Play className="w-7 h-7 ml-0.5" />}
        </button>

        <button
          onClick={skipToNext}
          className="p-3 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
        >
          <SkipForward className="w-5 h-5" />
        </button>

        <PomodoroSettings />
        <button
          onClick={requestNotificationPermission}
          title="Activar notificaciones"
          className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
        >
          <Bell className="w-5 h-5" />
        </button>
      </div>

      {/* Sound controls */}
      <div className="mt-10">
        <SoundSelector />
      </div>
    </div>
  );
}
