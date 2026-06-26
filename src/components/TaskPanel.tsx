"use client";

import { useState, useRef, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Trash2,
  Check,
  Edit3,
  X,
  Filter,
  Tag,
  Zap,
  AlertTriangle,
  ChevronDown,
  CheckSquare,
  Calendar,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { useTaskStore } from "@/stores/task-store";
import type { Task, UrgencyLevel, EnergyLevel } from "@/lib/types";
import { URGENCY_COLORS, ENERGY_COLORS, DEFAULT_CATEGORIES } from "@/lib/constants";

// ─── Badge ────────────────────────────────────────────────
function UrgencyBadge({ level }: { level: UrgencyLevel }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full border ${URGENCY_COLORS[level]}`}>
      <AlertTriangle className="w-3 h-3" />
      {level === "low" ? "Baja" : level === "medium" ? "Media" : "Alta"}
    </span>
  );
}

function EnergyBadge({ level }: { level: EnergyLevel }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full ${ENERGY_COLORS[level]}`}>
      <Zap className="w-3 h-3" />
      {level === "low" ? "Baja" : level === "medium" ? "Media" : "Alta"}
    </span>
  );
}

function formatDueDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

// ─── Task Item ───────────────────────────────────────────
function TaskItem({ task }: { task: Task }) {
  const { updateTask, removeTask, toggleComplete } = useTaskStore();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editTitle, setEditTitle] = useState(task.title);
  const [editDesc, setEditDesc] = useState(task.description || "");
  const [editUrgency, setEditUrgency] = useState<UrgencyLevel>(task.urgency);
  const [editEnergy, setEditEnergy] = useState<EnergyLevel>(task.energy);
  const [editCategory, setEditCategory] = useState(task.category || "");
  const [editDueDate, setEditDueDate] = useState(toDateInputValue(task.due_date));

  const saveEdit = async () => {
    if (!editTitle.trim()) return;
    setSaving(true);
    await updateTask(task.id, {
      title: editTitle.trim(),
      description: editDesc.trim() || null,
      urgency: editUrgency,
      energy: editEnergy,
      category: editCategory || null,
      due_date: editDueDate ? new Date(editDueDate).toISOString() : null,
    });
    setSaving(false);
    setEditing(false);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={`group relative p-4 rounded-2xl border transition-all duration-200 ${
        task.completed
          ? "bg-gray-50/80 border-gray-200 opacity-70"
          : "bg-white border-gray-100 shadow-sm hover:shadow-md"
      }`}
    >
      {editing ? (
        <div className="space-y-3">
          <input
            autoFocus
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-400 bg-white"
            placeholder="Título"
          />
          <textarea
            value={editDesc}
            onChange={(e) => setEditDesc(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-400 bg-white resize-none"
            placeholder="Descripción (opcional)"
            rows={2}
          />
          <div className="flex flex-wrap gap-2">
            <select
              value={editUrgency}
              onChange={(e) => setEditUrgency(e.target.value as UrgencyLevel)}
              className="text-xs px-2 py-1 rounded-lg border border-gray-200 bg-white"
            >
              <option value="low">Urgencia: Baja</option>
              <option value="medium">Urgencia: Media</option>
              <option value="high">Urgencia: Alta</option>
            </select>
            <select
              value={editEnergy}
              onChange={(e) => setEditEnergy(e.target.value as EnergyLevel)}
              className="text-xs px-2 py-1 rounded-lg border border-gray-200 bg-white"
            >
              <option value="low">Energía: Baja</option>
              <option value="medium">Energía: Media</option>
              <option value="high">Energía: Alta</option>
            </select>
            <select
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value)}
              className="text-xs px-2 py-1 rounded-lg border border-gray-200 bg-white"
            >
              <option value="">Sin categoría</option>
              {DEFAULT_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="date"
              value={editDueDate}
              onChange={(e) => setEditDueDate(e.target.value)}
              className="text-xs px-2 py-1 rounded-lg border border-gray-200 bg-white"
            />
          </div>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setEditing(false)} className="px-3 py-1.5 text-xs rounded-lg text-gray-500 hover:bg-gray-100">
              <X className="w-4 h-4" />
            </button>
            <button
              onClick={saveEdit}
              disabled={saving}
              className="px-4 py-1.5 text-xs rounded-lg bg-teal-600 text-white hover:bg-teal-700 transition-colors disabled:opacity-50 flex items-center gap-1"
            >
              {saving && <Loader2 className="w-3 h-3 animate-spin" />}
              Guardar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3">
          {/* Checkbox */}
          <button
            onClick={() => toggleComplete(task.id)}
            className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${
              task.completed
                ? "bg-teal-500 border-teal-500 text-white"
                : "border-gray-300 hover:border-teal-400"
            }`}
          >
            {task.completed && <Check className="w-3 h-3" />}
          </button>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <p className={`text-sm font-medium ${task.completed ? "line-through text-gray-400" : "text-gray-800"}`}>
              {task.title}
            </p>
            {task.description && (
              <p className="text-xs text-gray-400 mt-1 line-clamp-2">{task.description}</p>
            )}
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <UrgencyBadge level={task.urgency} />
              <EnergyBadge level={task.energy} />
              {task.category && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-600">
                  <Tag className="w-3 h-3" />
                  {task.category}
                </span>
              )}
              {task.due_date && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-blue-50 text-blue-600">
                  <Calendar className="w-3 h-3" />
                  {formatDueDate(task.due_date)}
                </span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => setEditing(true)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-teal-600 hover:bg-teal-50 transition-colors"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => removeTask(task.id)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ─── Create Task Form ────────────────────────────────────
function CreateTaskForm() {
  const { createTask } = useTaskStore();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [urgency, setUrgency] = useState<UrgencyLevel>("medium");
  const [energy, setEnergy] = useState<EnergyLevel>("medium");
  const [category, setCategory] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = async () => {
    if (!title.trim() || saving) return;
    setSaving(true);
    await createTask({
      title: title.trim(),
      description: description.trim() || null,
      urgency,
      energy,
      category: category || null,
      due_date: dueDate ? new Date(dueDate).toISOString() : null,
    });
    setTitle("");
    setDescription("");
    setUrgency("medium");
    setEnergy("medium");
    setCategory("");
    setDueDate("");
    setSaving(false);
    setOpen(false);
  };

  return (
    <div>
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="p-4 rounded-2xl border border-teal-200 bg-teal-50/50 space-y-3 mb-4">
              <input
                ref={inputRef}
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-400 bg-white"
                placeholder="¿Qué necesitas hacer?"
              />
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-400 bg-white resize-none"
                placeholder="Descripción (opcional)"
                rows={2}
              />
              <div className="flex flex-wrap gap-2">
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                  className="text-xs px-2 py-1.5 rounded-lg border border-gray-200 bg-white"
                >
                  <option value="low">Urgencia: Baja</option>
                  <option value="medium">Urgencia: Media</option>
                  <option value="high">Urgencia: Alta</option>
                </select>
                <select
                  value={energy}
                  onChange={(e) => setEnergy(e.target.value as EnergyLevel)}
                  className="text-xs px-2 py-1.5 rounded-lg border border-gray-200 bg-white"
                >
                  <option value="low">Energía: Baja</option>
                  <option value="medium">Energía: Media</option>
                  <option value="high">Energía: Alta</option>
                </select>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="text-xs px-2 py-1.5 rounded-lg border border-gray-200 bg-white"
                >
                  <option value="">Sin categoría</option>
                  {DEFAULT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="text-xs px-2 py-1.5 rounded-lg border border-gray-200 bg-white"
                  title="Fecha límite"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setOpen(false)}
                  className="px-3 py-1.5 text-xs rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={submit}
                  disabled={saving}
                  className="px-4 py-1.5 text-xs rounded-lg bg-teal-600 text-white hover:bg-teal-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-1"
                >
                  {saving && <Loader2 className="w-3 h-3 animate-spin" />}
                  Crear tarea
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border-2 border-dashed border-gray-200 text-sm text-gray-400 hover:border-teal-300 hover:text-teal-600 hover:bg-teal-50/50 transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          Nueva tarea
        </button>
      )}
    </div>
  );
}

// ─── Filters Bar ────────────────────────────────────────
function FiltersBar() {
  const { filter, setFilter } = useTaskStore();
  const [open, setOpen] = useState(false);

  return (
    <div className="mb-4">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 text-xs text-gray-500 hover:text-gray-700 transition-colors"
      >
        <Filter className="w-3.5 h-3.5" />
        Filtros
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap gap-2 mt-2">
              <select
                value={filter.urgency}
                onChange={(e) => setFilter({ urgency: e.target.value as UrgencyLevel | "all" })}
                className="text-xs px-2 py-1 rounded-lg border border-gray-200 bg-white"
              >
                <option value="all">Toda urgencia</option>
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
              </select>
              <select
                value={filter.completed}
                onChange={(e) => setFilter({ completed: e.target.value as "all" | "pending" | "done" })}
                className="text-xs px-2 py-1 rounded-lg border border-gray-200 bg-white"
              >
                <option value="all">Todas</option>
                <option value="pending">Pendientes</option>
                <option value="done">Completadas</option>
              </select>
              <select
                value={filter.category}
                onChange={(e) => setFilter({ category: e.target.value })}
                className="text-xs px-2 py-1 rounded-lg border border-gray-200 bg-white"
              >
                <option value="all">Toda categoría</option>
                {DEFAULT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Main Export ──────────────────────────────────────────
export default function TaskPanel() {
  const { tasks, filter, loading, error } = useTaskStore();

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (filter.urgency !== "all" && t.urgency !== filter.urgency) return false;
      if (filter.completed === "pending" && t.completed) return false;
      if (filter.completed === "done" && !t.completed) return false;
      if (filter.category !== "all" && t.category !== filter.category) return false;
      return true;
    });
  }, [tasks, filter]);

  const pendingCount = tasks.filter((t) => !t.completed).length;

  return (
    <div className="theme-zen h-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Tareas</h2>
          <p className="text-sm text-gray-400 mt-0.5">
            {pendingCount} pendiente{pendingCount !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      <FiltersBar />
      <CreateTaskForm />

      {error && (
        <div className="mt-4 flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-50 border border-rose-100 text-sm text-rose-600">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 flex flex-col items-center justify-center py-12 text-gray-400">
          <Loader2 className="w-8 h-8 animate-spin mb-3" />
          <p className="text-sm">Cargando tareas...</p>
        </div>
      ) : (
      <div className="mt-4 space-y-2">
        <AnimatePresence mode="popLayout">
          {filtered.map((task) => (
            <TaskItem key={task.id} task={task} />
          ))}
        </AnimatePresence>

        {filtered.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-12 text-gray-300"
          >
            <CheckSquare className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">Sin tareas por aquí ✨</p>
          </motion.div>
        )}
      </div>
      )}
    </div>
  );
}
