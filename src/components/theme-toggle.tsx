"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

function acompanharMontagem() {
  return () => {};
}

export function ThemeToggle() {
  const carregado = useSyncExternalStore(
    acompanharMontagem,
    () => true,
    () => false,
  );
  const { resolvedTheme, setTheme } = useTheme();

  if (!carregado) {
    return (
      <div className="fixed right-5 top-5 h-10 w-24" />
    );
  }

  const temaEscuro = resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(temaEscuro ? "light" : "dark")}
      className="fixed right-5 top-5 z-50 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      aria-label={
        temaEscuro
          ? "Ativar tema claro"
          : "Ativar tema escuro"
      }
    >
      {temaEscuro ? "☀ Claro" : "☾ Escuro"}
    </button>
  );
}
