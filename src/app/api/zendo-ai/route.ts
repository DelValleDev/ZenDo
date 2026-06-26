import { NextRequest, NextResponse } from "next/server";
import type { ZendoAIResponse, ZendoAction, TaskSummary } from "@/lib/types";

const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;
const MAX_MESSAGE_LENGTH = 2000;

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }

  if (entry.count >= RATE_LIMIT) return false;
  entry.count++;
  return true;
}

const TOOLS = [
  {
    type: "function" as const,
    function: {
      name: "create_task",
      description: "Crea una nueva tarea en la lista del usuario",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Título de la tarea" },
          urgency: { type: "string", enum: ["low", "medium", "high"] },
          energy: { type: "string", enum: ["low", "medium", "high"] },
          category: { type: "string" },
          due_date: { type: "string", description: "ISO 8601" },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "start_pomodoro",
      description: "Inicia un temporizador Pomodoro",
      parameters: {
        type: "object",
        properties: {
          duration_min: { type: "number" },
          type: { type: "string", enum: ["work", "short_break", "long_break"] },
        },
        required: ["duration_min"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "complete_task",
      description: "Marca una tarea como completada",
      parameters: {
        type: "object",
        properties: { task_id: { type: "string" } },
        required: ["task_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "delete_task",
      description: "Elimina una tarea",
      parameters: {
        type: "object",
        properties: { task_id: { type: "string" } },
        required: ["task_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "stop_pomodoro",
      description: "Detiene el Pomodoro activo",
      parameters: { type: "object", properties: {} },
    },
  },
];

function buildSystemPrompt(tasks: TaskSummary[]): string {
  const taskList =
    tasks.length > 0
      ? tasks
          .map(
            (t) =>
              `- [${t.completed ? "✓" : " "}] id="${t.id}" título="${t.title}" urgencia=${t.urgency}`,
          )
          .join("\n")
      : "(sin tareas)";

  return `Eres Zendo AI, asistente de productividad. Ejecuta acciones con las herramientas disponibles.

Tareas actuales:
${taskList}

Reglas: español, breve, zen. Usa task_id de la lista para completar/eliminar.`;
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { message: "Demasiadas solicitudes. Espera un momento.", actions: [] } satisfies ZendoAIResponse,
        { status: 429 },
      );
    }

    const body = await request.json();
    const userMessage = body.message;
    const tasks: TaskSummary[] = Array.isArray(body.tasks) ? body.tasks : [];

    if (!userMessage || typeof userMessage !== "string") {
      return NextResponse.json(
        { error: "Se requiere un campo 'message' de tipo string" },
        { status: 400 },
      );
    }

    if (userMessage.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        { message: `El mensaje no puede superar ${MAX_MESSAGE_LENGTH} caracteres.`, actions: [] } satisfies ZendoAIResponse,
        { status: 400 },
      );
    }

    const groqKey = process.env.GROQ_API_KEY;
    if (groqKey) {
      const groqResult = await callGroq(groqKey, userMessage, tasks);
      if (groqResult) return NextResponse.json(groqResult);
    }

    return NextResponse.json(parseLocalCommand(userMessage, tasks));
  } catch (error) {
    console.error("Zendo AI error:", error);
    return NextResponse.json(
      { message: "Error interno del servidor", actions: [] } satisfies ZendoAIResponse,
      { status: 500 },
    );
  }
}

async function callGroq(
  apiKey: string,
  userMessage: string,
  tasks: TaskSummary[],
): Promise<ZendoAIResponse | null> {
  const model = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: buildSystemPrompt(tasks) },
          { role: "user", content: userMessage },
        ],
        tools: TOOLS,
        tool_choice: "auto",
        temperature: 0.4,
        max_tokens: 400,
      }),
    });

    if (!res.ok) {
      console.error("Groq error:", res.status, "→ fallback local");
      return null;
    }

    const data = await res.json();
    const msg = data.choices?.[0]?.message;
    if (!msg) return null;

    const actions: ZendoAction[] = [];
    let message = msg.content || "";

    const toolCalls = msg.tool_calls ?? [];
    for (const tc of toolCalls) {
      const fnName = tc.function?.name;
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(tc.function?.arguments || "{}");
      } catch {
        args = {};
      }
      const built = buildActionFromFunction(fnName, args);
      if (built) {
        actions.push(built.action);
        if (!message) message = built.message;
      }
    }

    if (!message && actions.length === 0) return null;
    return { message: message || "Listo.", actions };
  } catch {
    return null;
  }
}

function buildActionFromFunction(
  fnName: string,
  args: Record<string, unknown>,
): { action: ZendoAction; message: string } | null {
  switch (fnName) {
    case "create_task":
      return {
        action: {
          type: "create_task",
          payload: {
            title: String(args.title || "Nueva tarea"),
            urgency: (args.urgency as "low" | "medium" | "high") || undefined,
            energy: (args.energy as "low" | "medium" | "high") || undefined,
            category: args.category ? String(args.category) : undefined,
            due_date: args.due_date ? String(args.due_date) : undefined,
          },
        },
        message: `✅ Tarea creada: "${args.title}"`,
      };
    case "start_pomodoro":
      return {
        action: {
          type: "start_pomodoro",
          payload: {
            duration_min: Number(args.duration_min) || 25,
            type: (args.type as "work" | "short_break" | "long_break") || "work",
          },
        },
        message: `⏱️ Pomodoro de ${args.duration_min || 25} min iniciado`,
      };
    case "complete_task":
      return {
        action: { type: "complete_task", payload: { task_id: String(args.task_id) } },
        message: "✓ Tarea completada",
      };
    case "delete_task":
      return {
        action: { type: "delete_task", payload: { task_id: String(args.task_id) } },
        message: "🗑️ Tarea eliminada",
      };
    case "stop_pomodoro":
      return {
        action: { type: "stop_pomodoro", payload: {} },
        message: "⏹️ Pomodoro detenido",
      };
    default:
      return null;
  }
}

function findTaskByHint(tasks: TaskSummary[], hint: string): TaskSummary | undefined {
  const h = hint.toLowerCase().trim();
  if (!h) return undefined;
  return (
    tasks.find((t) => t.title.toLowerCase() === h) ||
    tasks.find((t) => t.title.toLowerCase().includes(h)) ||
    tasks.find((t) => h.includes(t.title.toLowerCase()))
  );
}

function parseLocalCommand(text: string, tasks: TaskSummary[]): ZendoAIResponse {
  const lower = text.toLowerCase().trim();
  const actions: ZendoAction[] = [];

  // Pomodoro con minutos
  const pomodoroMin = lower.match(
    /(\d+)\s*(?:min(?:utos?)?|m)\b.*(?:pomodoro|timer|temporizador|enfoc|focus)|(?:pomodoro|timer|temporizador).*?(\d+)\s*(?:min(?:utos?)?|m)\b/,
  );
  if (pomodoroMin) {
    const mins = parseInt(pomodoroMin[1] || pomodoroMin[2], 10);
    actions.push({ type: "start_pomodoro", payload: { duration_min: mins, type: "work" } });
    return { message: `⏱️ Pomodoro de ${mins} min iniciado`, actions };
  }

  if (/(?:pon|inicia|empieza|start|arranca|abre).*(?:pomodoro|timer|temporizador|enfoque)/.test(lower)) {
    actions.push({ type: "start_pomodoro", payload: { duration_min: 25, type: "work" } });
    return { message: "⏱️ Pomodoro de 25 min iniciado", actions };
  }

  if (/(?:para|deten|stop|cancela).*(?:pomodoro|timer|temporizador)/.test(lower)) {
    actions.push({ type: "stop_pomodoro", payload: {} });
    return { message: "⏹️ Pomodoro detenido", actions };
  }

  // Organizar día
  if (/organiz.*(?:mi|el)\s*d[ií]a|planifica.*d[ií]a/.test(lower)) {
    const suggestions = [
      { title: "Revisar correos y mensajes", urgency: "medium" as const, category: "Trabajo" },
      { title: "Tarea más importante del día", urgency: "high" as const, category: "Trabajo" },
      { title: "Ejercicio o caminata", urgency: "low" as const, category: "Salud" },
      { title: "Estudio / Lectura", urgency: "medium" as const, category: "Estudio" },
      { title: "Revisión y cierre del día", urgency: "low" as const, category: "Personal" },
    ];
    for (const s of suggestions) {
      actions.push({
        type: "create_task",
        payload: { title: s.title, urgency: s.urgency, category: s.category },
      });
    }
    return {
      message: "🌿 He organizado tu día con 5 tareas sugeridas. ¡Ajústalas a tu gusto!",
      actions,
    };
  }

  // Listar tareas
  if (/(?:qué|que|lista|muéstrame|muestrame|cuántas|cuantas).*(?:tareas|pendiente)/.test(lower)) {
    const pending = tasks.filter((t) => !t.completed);
    if (pending.length === 0) {
      return { message: "✨ No tienes tareas pendientes.", actions: [] };
    }
    const list = pending.map((t) => `• ${t.title}`).join("\n");
    return { message: `Tienes ${pending.length} pendiente(s):\n${list}`, actions: [] };
  }

  // Completar tarea (por nombre o primera pendiente)
  const completeHint = lower.match(
    /(?:complet|marca|termin|hecho|listo).*(?:tarea|task)?\s*[:\-]?\s*(.+)/,
  );
  if (completeHint || /(?:complet|marca|termin).*(?:tarea|task)/.test(lower)) {
    const hint = completeHint?.[1]?.trim();
    const task = hint ? findTaskByHint(tasks, hint) : tasks.find((t) => !t.completed);
    if (task) {
      actions.push({ type: "complete_task", payload: { task_id: task.id } });
      return { message: `✓ Tarea completada: "${task.title}"`, actions };
    }
  }

  // Eliminar tarea
  const deleteHint = lower.match(/(?:elimina|borra|quita).*(?:tarea|task)?\s*[:\-]?\s*(.+)/);
  if (deleteHint || /(?:elimina|borra|quita).*(?:tarea|task)/.test(lower)) {
    const hint = deleteHint?.[1]?.trim();
    const task = hint
      ? findTaskByHint(tasks, hint)
      : tasks.filter((t) => !t.completed).at(-1);
    if (task) {
      actions.push({ type: "delete_task", payload: { task_id: task.id } });
      return { message: `🗑️ Tarea eliminada: "${task.title}"`, actions };
    }
  }

  // Crear tarea
  const taskMatch = lower.match(
    /(?:crea|añade|agrega|nueva|apunta|recordar|recuérdame|recuerdame)\s*(?:tarea|task|que)?\s*[:\-]?\s*(.+)/,
  );
  if (taskMatch) {
    const title = taskMatch[1].trim();
    actions.push({ type: "create_task", payload: { title } });
    return { message: `✅ Tarea creada: "${title}"`, actions };
  }

  // Estudiar + pomodoro
  const studyMatch = lower.match(
    /(?:tengo que|necesito|debo|voy a)\s+(?:estudiar|practicar|trabajar en)\s+(.+?)(?:\s+(\d+)\s*h(?:oras?)?)?$/,
  );
  if (studyMatch) {
    const subject = studyMatch[1].trim();
    const hours = studyMatch[2] ? parseInt(studyMatch[2], 10) : 1;
    actions.push({
      type: "create_task",
      payload: { title: `Estudiar ${subject}`, urgency: "high", category: "Estudio" },
    });
    actions.push({
      type: "start_pomodoro",
      payload: { duration_min: Math.min(hours * 60, 120), type: "work" },
    });
    return {
      message: `📚 Tarea creada y Pomodoro de ${hours}h para "${subject}"`,
      actions,
    };
  }

  // Saludos / ayuda
  if (/^(hola|hey|buenas|ayuda|help)\b/.test(lower)) {
    return {
      message:
        "🌿 Hola, soy Zendo AI (modo gratuito). Puedo:\n• Crear tareas: \"Crea tarea: Comprar leche\"\n• Pomodoro: \"Pon 25 min de pomodoro\"\n• Organizar: \"Organiza mi día\"\n• Completar: \"Marca tarea: estudiar\"",
      actions: [],
    };
  }

  return {
    message:
      'No entendí bien. Prueba:\n• "Crea tarea: Estudiar física"\n• "25 min de pomodoro"\n• "Organiza mi día"\n• "Marca tarea: comprar leche"',
    actions: [],
  };
}
