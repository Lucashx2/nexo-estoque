"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

function Enviar({ texto }: { texto: string }) {
  const { pending } = useFormStatus();
  return <button disabled={pending} className="rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50" type="submit">{pending ? "Aguarde…" : texto}</button>;
}

export function FormularioAcesso({ action, texto, children }: {
  action: (formData: FormData) => Promise<void>;
  texto: string;
  children: ReactNode;
}) {
  return <form action={action} className="space-y-4">{children}<Enviar texto={texto} /></form>;
}

export function CampoAcesso({ nome, titulo, tipo = "text", autoComplete, ...props }: {
  nome: string;
  titulo: string;
  tipo?: "text" | "email" | "password";
  autoComplete?: string;
  minLength?: number;
  maxLength?: number;
}) {
  return <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">{titulo}<input name={nome} type={tipo} autoComplete={autoComplete} required {...props} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" /></label>;
}
