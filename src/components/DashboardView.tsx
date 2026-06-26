"use client";

import { useMemo, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  CheckSquare,
  Timer,
  Flame,
  TrendingUp,
  AlertTriangle,
  Zap,
  Target,
} from "lucide-react";
import { useTaskStore } from "@/stores/task-store";
import { usePomodoroStore } from "@/stores/pomodoro-store";
import { useAuth } from "@/hooks/useAuth";
import { fetchPomodoroStats } from "@/lib/data/pomodoro";

function StatCard({
  icon: Icon,
  label,
  value,
  gradient,
  delay = 0,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  gradient: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4 }}
      className="p-5 rounded-2xl bg-white border border-gray-100 shadow-sm hover:shadow-md transition-shadow"
    >
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        <span className="text-sm text-gray-400 font-medium">{label}</span>
      </div>
      <p className="text-3xl font-bold text-gray-800">{value}</p>
    </motion.div>
  );
}

export default function DashboardView() {
  const { tasks } = useTaskStore();
  const { round, totalRounds } = usePomodoroStore();
  const { user } = useAuth();
  const [pomoStats, setPomoStats] = useState({ today: 0, week: 0 });

  useEffect(() => {
    if (user?.id) {
      fetchPomodoroStats(user.id).then(setPomoStats).catch(console.error);
    } else {
      setPomoStats({ today: 0, week: 0 });
    }
  }, [user?.id]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const pending = total - completed;
    const highUrgency = tasks.filter((t) => t.urgency === "high" && !t.completed).length;
    return { total, completed, pending, highUrgency };
  }, [tasks]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Buenos días";
    if (hour < 18) return "Buenas tardes";
    return "Buenas noches";
  }, []);

  return (
    <div className="theme-beige">
      {/* Hero greeting */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-3xl font-bold text-gray-800">{greeting} 🌿</h1>
        <p className="text-gray-400 mt-1">Aquí tienes un resumen de tu día.</p>
      </motion.div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          icon={CheckSquare}
          label="Completadas"
          value={stats.completed}
          gradient="from-teal-400 to-emerald-500"
          delay={0}
        />
        <StatCard
          icon={Target}
          label="Pendientes"
          value={stats.pending}
          gradient="from-amber-400 to-orange-400"
          delay={0.1}
        />
        <StatCard
          icon={AlertTriangle}
          label="Alta urgencia"
          value={stats.highUrgency}
          gradient="from-rose-400 to-red-500"
          delay={0.2}
        />
        <StatCard
          icon={Flame}
          label={user ? "Pomodoros hoy" : "Pomodoro"}
          value={user ? pomoStats.today : `${round}/${totalRounds}`}
          gradient="from-violet-400 to-purple-500"
          delay={0.3}
        />
      </div>

      {user && pomoStats.week > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="mb-8 p-4 rounded-2xl bg-violet-50/50 border border-violet-100 flex items-center gap-3"
        >
          <Timer className="w-5 h-5 text-violet-500" />
          <p className="text-sm text-gray-600">
            <span className="font-semibold text-violet-700">{pomoStats.week}</span> sesiones de trabajo esta semana
          </p>
        </motion.div>
      )}

      {/* Quick task list */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="p-6 rounded-2xl bg-white border border-gray-100 shadow-sm"
      >
        <h3 className="text-lg font-semibold text-gray-700 mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-teal-500" />
          Tareas prioritarias
        </h3>
        {tasks.filter((t) => !t.completed && t.urgency === "high").length > 0 ? (
          <ul className="space-y-2">
            {tasks
              .filter((t) => !t.completed && t.urgency === "high")
              .slice(0, 5)
              .map((t) => (
                <li
                  key={t.id}
                  className="flex items-center gap-3 p-3 rounded-xl bg-rose-50/50 border border-rose-100"
                >
                  <Zap className="w-4 h-4 text-rose-500 shrink-0" />
                  <span className="text-sm text-gray-700 font-medium">{t.title}</span>
                  {t.category && (
                    <span className="ml-auto text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                      {t.category}
                    </span>
                  )}
                </li>
              ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-300 text-center py-6">
            No hay tareas de alta urgencia. ¡Bien hecho! ✨
          </p>
        )}
      </motion.div>
    </div>
  );
}
