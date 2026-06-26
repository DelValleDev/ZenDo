import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Zendo — Productividad Zen",
  description:
    "Plataforma de productividad todo-en-uno con Pomodoro, tareas e IA. Usa sin cuenta o sincroniza en la nube.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://zendo.app"),
  openGraph: {
    title: "Zendo — Productividad Zen",
    description:
      "Organiza tu día con tareas, Pomodoro y asistente IA. Modo invitado o cuenta con sincronización.",
    type: "website",
    locale: "es_ES",
    siteName: "Zendo",
  },
  twitter: {
    card: "summary",
    title: "Zendo — Productividad Zen",
    description: "Tareas, Pomodoro e IA en una sola app zen.",
  },
  icons: {
    icon: "/icon",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
