"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Sidebar, { type View } from "@/components/Sidebar";
import DashboardView from "@/components/DashboardView";
import TaskPanel from "@/components/TaskPanel";
import PomodoroTimer from "@/components/PomodoroTimer";
import AIChat from "@/components/AIChat";
import { useAuth } from "@/hooks/useAuth";
import { useTaskStore } from "@/stores/task-store";

const pageVariants = {
  initial: { opacity: 0, y: 8 },
  enter: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
};

export default function Home() {
  const [view, setView] = useState<View>("dashboard");
  const { loading: authLoading } = useAuth();
  const loadTasks = useTaskStore((s) => s.loadTasks);

  useEffect(() => {
    if (!authLoading) {
      loadTasks();
    }
  }, [authLoading, loadTasks]);

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--bg-primary)]">
      <Sidebar activeView={view} onNavigate={setView} />

      <main className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto px-6 py-8 lg:px-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              variants={pageVariants}
              initial="initial"
              animate="enter"
              exit="exit"
              transition={{ duration: 0.25, ease: "easeOut" }}
            >
              {view === "dashboard" && <DashboardView />}
              {view === "tasks" && <TaskPanel />}
              {view === "pomodoro" && (
                <div className="flex justify-center pt-8">
                  <PomodoroTimer />
                </div>
              )}
              {view === "ai" && <AIChat />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
