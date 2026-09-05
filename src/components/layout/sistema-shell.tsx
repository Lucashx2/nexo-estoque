"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Boxes,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Upload,
  ShoppingCart,
  Tags,
  Truck,
  Users,
  X,
} from "lucide-react";

type SistemaShellProps = {
  children: ReactNode;
  usuarioNome: string;
  usuarioEmail: string;
  empresaNome: string;
};

const itensNavegacao = [
  {
    nome: "Visão geral",
    href: "/painel",
    icone: LayoutDashboard,
  },
  {
    nome: "Cadastros",
    href: "/cadastros",
    icone: Tags,
  },
  {
    nome: "Fornecedores",
    href: "/fornecedores",
    icone: Truck,
  },
  {
    nome: "Produtos",
    href: "/produtos",
    icone: Package,
  },
  {
    nome: "Importação",
    href: "/importacao",
    icone: Upload,
  },
  {
    nome: "Movimentações",
    href: "/movimentacoes",
    icone: ArrowLeftRight,
  },
  {
    nome: "Inventário",
    href: "/inventario",
    icone: ClipboardCheck,
  },
  {
    nome: "Compras",
    href: "/compras",
    icone: ShoppingCart,
  },
  {
    nome: "Relatórios",
    href: "/relatorios",
    icone: BarChart3,
  },
  {
    nome: "Usuários",
    href: "/usuarios",
    icone: Users,
  },
];

export function SistemaShell({
  children,
  usuarioNome,
  usuarioEmail,
  empresaNome,
}: SistemaShellProps) {
  const pathname = usePathname();
  const [menuAberto, setMenuAberto] = useState(false);

  const iniciais = usuarioNome
    .split(" ")
    .slice(0, 2)
    .map((nome) => nome[0])
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950">
      {menuAberto && (
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={() => setMenuAberto(false)}
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform dark:border-slate-800 dark:bg-slate-900 ${
          menuAberto
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex h-20 items-center justify-between border-b border-slate-200 px-6 dark:border-slate-800">
          <Link
            href="/painel"
            className="flex items-center gap-3"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <Boxes size={22} />
            </span>

            <span>
              <strong className="block text-sm text-slate-900 dark:text-slate-100">
                Nexo Estoque
              </strong>

              <small className="text-xs text-slate-500 dark:text-slate-400">
                Gestão inteligente
              </small>
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMenuAberto(false)}
            className="text-slate-500 lg:hidden"
            aria-label="Fechar menu"
          >
            <X size={22} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          {itensNavegacao.map((item) => {
            const ativo =
              pathname === item.href ||
              pathname.startsWith(`${item.href}/`);

            const Icone = item.icone;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuAberto(false)}
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
                  ativo
                    ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                }`}
              >
                <Icone size={19} />
                {item.nome}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              {iniciais}
            </span>

            <div className="min-w-0">
              <strong className="block truncate text-sm text-slate-900 dark:text-slate-100">
                {usuarioNome}
              </strong>

              <small className="block truncate text-xs text-slate-500 dark:text-slate-400">
                {usuarioEmail}
              </small>
            </div>
          </div>

          <Link href="/conta" onClick={() => setMenuAberto(false)} className="mb-2 block rounded-lg px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950">Minha conta</Link>
          <form action="/auth/logout" method="post">
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 dark:text-slate-300 dark:hover:bg-red-950 dark:hover:text-red-300"
            >
              <LogOut size={18} />
              Sair
            </button>
          </form>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-20 items-center border-b border-slate-200 bg-white/90 px-5 pr-32 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 sm:px-8 sm:pr-36">
          <button
            type="button"
            onClick={() => setMenuAberto(true)}
            className="mr-4 text-slate-600 dark:text-slate-300 lg:hidden"
            aria-label="Abrir menu"
          >
            <Menu size={24} />
          </button>

          <div className="min-w-0 flex-1">
            <span className="block text-xs text-slate-500 dark:text-slate-400">
              Empresa
            </span>

            <strong className="block truncate text-sm text-slate-900 dark:text-slate-100">
              {empresaNome}
            </strong>
          </div>

          <button
            type="button"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="Notificações"
          >
            <Bell size={20} />
          </button>
        </header>

        <main className="p-5 sm:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
