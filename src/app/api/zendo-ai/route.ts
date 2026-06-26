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

const FUNCTIONS = [
  {
    name: "create_task",
    description: "Crea una nueva tarea en la lista del usuario",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Título de la tarea" },
        urgency: { type: "string", enum: ["low", "medium", "high"], description: "Nivel de urgencia" },
        energy: { type: "string", enum: ["low", "medium", "high"], description: "Nivel de energía requerido" },
        category: { type: "string", description: "Categoría: Trabajo, Estudio, Personal, Salud, Creatividad" },
        due_date: { type: "string", description: "Fecha límite en ISO 8601" },
      },
      required: ["title"],
    },
  },
  {
    name: "start_pomodoro",
    description: "Inicia un temporizador Pomodoro con la duración especificada",
    parameters: {
      type: "object",
      properties: {
        duration_min: { type: "number", description: "Duración en minutos" },
        type: { type: "string", enum: ["work", "short_break", "long_break"], description: "Tipo de sesión" },
      },
      required: ["duration_min"],
    },
  },
  {
    name: "complete_task",
    description: "Marca una tarea como completada usando su ID",
    parameters: {
      type: "object",
      properties: {
        task_id: { type: "string", description: "ID de la tarea (de la lista proporcionada)" },
      },
      required: ["task_id"],
    },
  },
  {
    name: "delete_task",
    description: "Elimina una tarea usando su ID",
    parameters: {
      type: "object",
      properties: {
        task_id: { type: "string", description: "ID de la tarea a eliminar" },
      },
      required: ["task_id"],
    },
  },
  {
    name: "stop_pomodoro",
    description: "Detiene y reinicia el temporizador Pomodoro activo",
    parameters: {
      type: "object",
      properties: {},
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

  return `Eres Zendo AI, un asistente de productividad amable y eficiente.
Tu trabajo es interpretar las solicitudes del usuario y ejecutar acciones en la app.

Tareas actuales del usuario:
${taskList}

Reglas:
- Si el usuario pide crear tareas, usa create_task.
- Si pide completar o marcar una tarea, usa complete_task con el task_id correcto de la lista.
- Si pide eliminar o borrar una tarea, usa delete_task con el task_id correcto.
- Si pide iniciar un Pomodoro, usa start_pomodoro (por defecto 25 min, tipo "work").
- Si pide parar o detener el pomodoro, usa stop_pomodoro.
- Si pide "organizar mi día", crea 3-5 tareas sugeridas basadas en lo que diga.
- Si no necesitas ejecutar ninguna función, simplemente responde con un mensaje útil.
- Responde siempre en español.
- Sé breve y zen. 🌿`;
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

    const apiKey = process.env.GEMINI_API_KEY;
    const systemPrompt = buildSystemPrompt(tasks);

    if (!apiKey) {
      const response = parseLocalCommand(userMessage, tasks);
      return NextResponse.json(response);
    }

    const model = process.env.GEMINI_MODEL || "gemini-2.0-flash-lite";
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userMessage }] }],
          tools: [{ functionDeclarations: FUNCTIONS }],
          toolConfig: { functionCallingConfig: { mode: "AUTO" } },
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 512,
          },
        }),
      },
    );

    if (!geminiRes.ok) {
      console.error("Gemini error:", geminiRes.status);
      return NextResponse.json(
        { message: "No pude procesar tu solicitud. Inténtalo de nuevo.", actions: [] } satisfies ZendoAIResponse,
        { status: 502 },
      );
    }

    const geminiData = await geminiRes.json();
    const parts = geminiData.candidates?.[0]?.content?.parts ?? [];

    const actions: ZendoAction[] = [];
    let message = "";

    for (const part of parts) {
      if (part.functionCall) {
        const { name, args = {} } = part.functionCall;
        const built = buildActionFromFunction(name, args);
        if (built) {
          actions.push(built.action);
          message = built.message;
        }
      } else if (part.text && !message) {
        message = part.text;
      }
    }

    if (!message && actions.length === 0) {
      message = "No obtuve respuesta de la IA.";
    }

    return NextResponse.json({ message, actions } satisfies ZendoAIResponse);
  } catch (error) {
    console.error("Zendo AI error:", error);
    return NextResponse.json(
      { message: "Error interno del servidor", actions: [] } satisfies ZendoAIResponse,
      { status: 500 },
    );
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

function parseLocalCommand(text: string, tasks: TaskSummary[]): ZendoAIResponse {
  const lower = text.toLowerCase().trim();
  const actions: ZendoAction[] = [];

  const pomodoroMatch = lower.match(
    /(?:pon|inicia|empieza|start|arranca).*(?:pomodoro|timer|temporizador).*?(\d+)\s*min/,
  );
  if (pomodoroMatch) {
    const mins = parseInt(pomodoroMatch[1], 10);
    actions.push({
      type: "start_pomodoro",
      payload: { duration_min: mins, type: "work" },
    });
    return { message: `⏱️ Pomodoro de ${mins} min iniciado`, actions };
  }

  if (/(?:pon|inicia|empieza|start).*(?:pomodoro|timer)/.test(lower)) {
    actions.push({
      type: "start_pomodoro",
      payload: { duration_min: 25, type: "work" },
    });
    return { message: "⏱️ Pomodoro de 25 min iniciado", actions };
  }

  if (/(?:para|deten|stop).*(?:pomodoro|timer)/.test(lower)) {
    actions.push({ type: "stop_pomodoro", payload: {} });
    return { message: "⏹️ Pomodoro detenido", actions };
  }

  if (/organiz.*(?:mi|el)\s*d[ií]a/.test(lower)) {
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

  const completeMatch = lower.match(/(?:complet|marca|termin).*(?:tarea|task)/);
  if (completeMatch && tasks.length > 0) {
    const pending = tasks.find((t) => !t.completed);
    if (pending) {
      actions.push({ type: "complete_task", payload: { task_id: pending.id } });
      return { message: `✓ Tarea completada: "${pending.title}"`, actions };
    }
  }

  const deleteMatch = lower.match(/(?:elimina|borra|quita).*(?:tarea|task)/);
  if (deleteMatch && tasks.length > 0) {
    const task = tasks[tasks.length - 1];
    actions.push({ type: "delete_task", payload: { task_id: task.id } });
    return { message: `🗑️ Tarea eliminada: "${task.title}"`, actions };
  }

  const taskMatch = lower.match(/(?:crea|añade|agrega|nueva)\s*(?:tarea|task):?\s*(.+)/);
  if (taskMatch) {
    actions.push({
      type: "create_task",
      payload: { title: taskMatch[1].trim() },
    });
    return { message: `✅ Tarea creada: "${taskMatch[1].trim()}"`, actions };
  }

  const studyMatch = lower.match(
    /(?:tengo que|necesito|debo)\s+(?:estudiar|practicar|trabajar en)\s+(.+?)(?:\s+(\d+)\s*h(?:oras?)?)?$/,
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

  return {
    message:
      'No estoy seguro de qué quieres hacer. Prueba con:\n• "Crea tarea: Estudiar física"\n• "Pon un pomodoro de 25 min"\n• "Organiza mi día"',
    actions: [],
  };
}
