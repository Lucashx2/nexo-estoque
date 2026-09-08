"use client";

import { Eye, EyeOff } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { useFormStatus } from "react-dom";

type FormularioAcessoProps = {
  action: (formData: FormData) => void | Promise<void>;
  children: ReactNode;
  texto: string;
};

type CampoAcessoProps = {
  autoComplete?: string;
  maxLength?: number;
  minLength?: number;
  nome: string;
  tipo?: "email" | "password" | "text";
  titulo: string;
};

function BotaoEnvio({ texto }: { texto: string }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Aguarde..." : texto}
    </button>
  );
}

export function FormularioAcesso({
  action,
  children,
  texto,
}: FormularioAcessoProps) {
  return (
    <form action={action} className="space-y-5">
      {children}
      <BotaoEnvio texto={texto} />
    </form>
  );
}

export function CampoAcesso({
  autoComplete,
  maxLength,
  minLength,
  nome,
  tipo = "text",
  titulo,
}: CampoAcessoProps) {
  const [senhaVisivel, setSenhaVisivel] = useState(false);
  const campoSenha = tipo === "password";

  return (
    <div>
      <label
        htmlFor={nome}
        className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
      >
        {titulo}
      </label>
      <div className="relative">
        <input
          id={nome}
          name={nome}
          type={campoSenha && senhaVisivel ? "text" : tipo}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={maxLength}
          required
          className={`w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 ${campoSenha ? "pr-12" : ""}`}
        />

        {campoSenha && (
          <button
            type="button"
            onClick={() => setSenhaVisivel((visivel) => !visivel)}
            aria-label={senhaVisivel ? "Ocultar senha" : "Visualizar senha"}
            aria-controls={nome}
            aria-pressed={senhaVisivel}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-slate-500 hover:text-emerald-700 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-emerald-700 dark:text-slate-400 dark:hover:text-emerald-400"
          >
            {senhaVisivel ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        )}
      </div>
    </div>
  );
}
