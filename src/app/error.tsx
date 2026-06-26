"use client";

import { useEffect } from "react";
import { Leaf, RefreshCw } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App error:", error);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-teal-50 to-emerald-50 px-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-400 to-red-500 flex items-center justify-center mb-6 shadow-lg">
        <Leaf className="w-8 h-8 text-white" />
      </div>
      <h1 className="text-2xl font-bold text-gray-800 mb-2">Algo salió mal</h1>
      <p className="text-gray-500 mb-8 max-w-md">
        Ocurrió un error inesperado. Puedes intentar de nuevo.
      </p>
      <button
        onClick={reset}
        className="flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 text-white font-medium hover:bg-teal-700 transition-colors"
      >
        <RefreshCw className="w-4 h-4" />
        Reintentar
      </button>
    </div>
  );
}
