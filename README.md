# Zendo — Plataforma de Productividad

ZenDo es una app de productividad con **tareas**, **Pomodoro** y **asistente IA**. Funciona en **modo invitado** (datos en localStorage) o con **cuenta opcional** (sincronización en Supabase).

## Características

- Dashboard con resumen del día
- Gestión de tareas (urgencia, energía, categoría, fecha límite)
- Temporizador Pomodoro con sonidos ambientales
- Zendo AI: crear tareas, completar, eliminar y controlar Pomodoro por chat
- Login opcional para multi-dispositivo

## Setup local

```bash
npm install
cp .env.local.example .env.local   # Rellena las variables
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000). No necesitas login para usar la app.

### Variables de entorno

| Variable | Dónde | Descripción |
|----------|-------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Cliente + servidor | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Cliente + servidor | Clave anónima (pública, con RLS) |
| `GROQ_API_KEY` | Solo servidor | Groq gratis (opcional; sin ella usa parser local $0) |
| `GROQ_MODEL` | Solo servidor | Modelo Groq (default: `qwen/qwen3-32b`) |

### Modelos Groq recomendados (todos con tier gratuito)

| Modelo | Cuándo usarlo |
|--------|----------------|
| **`qwen/qwen3-32b`** (default) | Mejor equilibrio: barato, entiende español, ejecuta varias acciones (tarea + pomodoro) |
| `llama-3.3-70b-versatile` | Máxima calidad en tools; más caro en tokens |
| `openai/gpt-oss-20b` | El más barato; a veces falla si pides 2 cosas a la vez |
| Parser local (sin key) | $0 siempre; frases simples en español |
| `NEXT_PUBLIC_APP_URL` | Metadata OG | URL de producción (opcional) |

## Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com)
2. Ejecuta el SQL de `supabase/schema.sql` en el SQL Editor
3. En **Authentication → Providers**, habilita Email
4. En **Authentication → URL Configuration**, añade:
   - `http://localhost:3000/auth/callback` (desarrollo)
   - `https://tu-dominio.vercel.app/auth/callback` (producción)

### Flujo invitado vs cuenta

| Modo | Persistencia | Sync |
|------|--------------|------|
| Invitado | localStorage (`zendo-task-store`, `zendo-pomodoro`) | Solo en este navegador |
| Con cuenta | Supabase (tareas, perfil, logs Pomodoro) | Multi-dispositivo |

Al iniciar sesión, las tareas locales se **migran automáticamente** a la nube sin duplicar.

## Deploy en Vercel (recomendado)

1. Sube el repo a GitHub (`.gitignore` ya excluye `.env.local`)
2. Importa en [vercel.com](https://vercel.com) → detecta Next.js automáticamente
3. Añade las variables de entorno en el dashboard de Vercel
4. Deploy → copia la URL y configúrala en Supabase redirect URLs

```bash
npm run build   # Verificar build local antes de deploy
npm start       # Probar producción localmente
```

### Checklist de producción

- [ ] Schema SQL ejecutado en Supabase remoto
- [ ] Email auth habilitado
- [ ] Redirect URLs configuradas
- [ ] `GROQ_API_KEY` en Vercel solo si quieres IA Groq (opcional; sin ella funciona gratis)
- [ ] `npm run build` pasa sin errores

## Alternativa: Render

Si prefieres Render, crea un Web Service Node con:

- **Build:** `npm install && npm run build`
- **Start:** `npm start`
- Mismas variables de entorno que Vercel

## Scripts

| Comando | Descripción |
|---------|-------------|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm start` | Servidor de producción |
| `npm run lint` | ESLint |

## Licencia

ISC
