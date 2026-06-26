"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Send, Loader2, Bot, User } from "lucide-react";
import { useTaskStore } from "@/stores/task-store";
import { usePomodoroStore } from "@/stores/pomodoro-store";
import type { ZendoAIResponse, ZendoAction } from "@/lib/types";
import { v4 as uuidv4 } from "uuid";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  actions?: ZendoAction[];
}

export default function AIChat() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "¡Hola! Soy Zendo AI. Puedo ayudarte a organizar tu día, crear tareas o configurar tu Pomodoro. Prueba: \"Organiza mi día\" o \"Pon un pomodoro de 30 min\".",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { tasks, createTask, updateTask, removeTask } = useTaskStore();
  const { setDurations, start, setMode, pause, reset } = usePomodoroStore();

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const executeActions = async (actions: ZendoAction[]) => {
    for (const action of actions) {
      switch (action.type) {
        case "create_task": {
          await createTask({
            title: action.payload.title,
            urgency: action.payload.urgency || "medium",
            energy: action.payload.energy || "medium",
            category: action.payload.category || null,
            due_date: action.payload.due_date || null,
          });
          break;
        }
        case "complete_task": {
          const task = tasks.find((t) => t.id === action.payload.task_id);
          if (task && !task.completed) {
            await updateTask(action.payload.task_id, { completed: true });
          }
          break;
        }
        case "delete_task": {
          await removeTask(action.payload.task_id);
          break;
        }
        case "start_pomodoro": {
          const type = action.payload.type || "work";
          setDurations({ [type]: action.payload.duration_min });
          setMode(type);
          setTimeout(() => start(), 300);
          break;
        }
        case "stop_pomodoro": {
          pause();
          reset();
          break;
        }
        default:
          break;
      }
    }
  };

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: Message = { id: uuidv4(), role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    const taskSummaries = tasks.map((t) => ({
      id: t.id,
      title: t.title,
      urgency: t.urgency,
      completed: t.completed,
    }));

    try {
      const res = await fetch("/api/zendo-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, tasks: taskSummaries }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || "Error del servidor");
      }

      const data: ZendoAIResponse = await res.json();

      const assistantMsg: Message = {
        id: uuidv4(),
        role: "assistant",
        content: data.message,
        actions: data.actions,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (data.actions?.length) {
        await executeActions(data.actions);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: uuidv4(),
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "Lo siento, hubo un error. Verifica que tu API key esté configurada en .env.local.",
        },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="theme-dark-cafe flex flex-col h-full max-h-[calc(100vh-8rem)]">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-md">
          <Sparkles className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-800">Zendo AI</h2>
          <p className="text-xs text-gray-400">Tu asistente de productividad</p>
        </div>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto space-y-3 pr-2 mb-4 rounded-2xl bg-gray-50/50 p-4"
      >
        <AnimatePresence>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {msg.role === "assistant" && (
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4 text-white" />
                </div>
              )}
              <div
                className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-teal-600 text-white rounded-br-md"
                    : "bg-white border border-gray-100 text-gray-700 rounded-bl-md shadow-sm"
                }`}
              >
                {msg.content}
                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-gray-100 space-y-1">
                    {msg.actions.map((a, i) => (
                      <div key={i} className="text-xs text-gray-400 font-mono">
                        ✦ {a.type}: {JSON.stringify(a.payload)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {msg.role === "user" && (
                <div className="w-7 h-7 rounded-lg bg-gray-200 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4 text-gray-500" />
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {loading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <div className="bg-white border border-gray-100 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
              <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />
            </div>
          </motion.div>
        )}
      </div>

      {/* Input */}
      <div className="flex gap-2">
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Escribe un comando o pregunta..."
          disabled={loading}
          maxLength={2000}
          className="flex-1 px-4 py-3 text-sm rounded-2xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-violet-400 disabled:opacity-50"
        />
        <button
          onClick={send}
          disabled={loading || !input.trim()}
          className="px-4 py-3 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 text-white hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
