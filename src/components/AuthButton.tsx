"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { LogIn, LogOut, User, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

interface AuthButtonProps {
  collapsed?: boolean;
}

export default function AuthButton({ collapsed = false }: AuthButtonProps) {
  const { user, loading, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  if (loading) {
    return (
      <div className="px-3 py-2 flex items-center justify-center">
        <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <Link
        href="/auth/login"
        className="mx-3 mb-2 flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-500 hover:bg-teal-50 hover:text-teal-700 transition-colors"
      >
        <LogIn className="w-4 h-4 shrink-0" />
        <AnimatePresence>
          {!collapsed && (
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              Iniciar sesión
            </motion.span>
          )}
        </AnimatePresence>
      </Link>
    );
  }

  const displayName =
    user.user_metadata?.display_name ||
    user.email?.split("@")[0] ||
    "Usuario";

  return (
    <div className="mx-3 mb-2">
      <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-teal-50/80 border border-teal-100">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center shrink-0">
          <User className="w-4 h-4 text-white" />
        </div>
        <AnimatePresence>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 min-w-0"
            >
              <p className="text-xs font-medium text-gray-700 truncate">{displayName}</p>
              <p className="text-[10px] text-gray-400 truncate">{user.email}</p>
            </motion.div>
          )}
        </AnimatePresence>
        <button
          onClick={handleSignOut}
          disabled={signingOut}
          title="Cerrar sesión"
          className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50"
        >
          {signingOut ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <LogOut className="w-4 h-4" />
          )}
        </button>
      </div>
    </div>
  );
}
