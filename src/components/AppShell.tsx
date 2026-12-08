"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookOpen, Flame, Layers, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/components/ui/primitives";

interface AppShellProps {
  children: ReactNode;
  focusMode?: boolean;
  dueCount?: number;
  syncLabel?: string;
  goalLabel?: string;
}

const LEFT_NAV = [
  { href: "/", label: "Agora", icon: Flame },
  { href: "/trilhas", label: "Trilhas", icon: BookOpen },
];

const RIGHT_NAV = [
  { href: "/revisao", label: "Revisão", icon: Layers },
  { href: "/progresso", label: "Progresso", icon: BarChart3 },
];

export function AppShell({
  children,
  focusMode = false,
  dueCount = 0,
  syncLabel,
  goalLabel = "2h",
}: AppShellProps) {
  const pathname = usePathname() || "/";
  const isFocus = focusMode || pathname === "/bloco" || pathname.startsWith("/bloco/");

  if (isFocus) {
    return (
      <div className="min-h-dvh bg-[var(--bg)] text-[var(--ink)]">
        <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 sm:py-8">{children}</main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--ink)] md:flex">
      {/* Desktop calm left rail */}
      <aside
        aria-label="Navegação principal"
        className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:justify-between md:border-r md:border-[var(--border)] md:bg-[var(--surface)]/80 md:px-4 md:py-6 md:sticky md:top-0 md:h-dvh"
      >
        <div className="flex flex-col gap-6">
          <Link href="/" className="flex items-center gap-3 px-2 py-1">
            <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-[var(--accent)] text-white shadow-[0_6px_16px_-6px_rgba(229,88,12,0.65)]">
              <Sparkles className="size-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col">
              <span className="text-base font-extrabold tracking-tight text-[var(--ink)]">
                Foco Bancário
              </span>
              <span className="text-xs text-[var(--ink-muted)]">Cesgranrio · {goalLabel}/dia</span>
            </div>
          </Link>

          <Link
            href="/scanner"
            className={cn(
              "pressable flex items-center justify-center gap-2 rounded-full px-4 min-h-12 text-sm font-bold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] shadow-[var(--shadow-fab)]",
              pathname === "/scanner" && "ring-2 ring-offset-2 ring-[var(--accent-bright)]"
            )}
          >
            <Sparkles className="size-4" aria-hidden="true" />
            Escanear questão
          </Link>

          <nav aria-label="Menu desktop" className="flex flex-col gap-1.5">
            {[...LEFT_NAV, ...RIGHT_NAV].map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "pressable flex items-center justify-between rounded-2xl px-3.5 min-h-11 text-sm font-semibold",
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      : "text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                  )}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="size-4.5" aria-hidden="true" />
                    {item.label}
                  </span>
                  {item.href === "/revisao" && dueCount > 0 ? (
                    <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11px] font-bold text-white font-mono-num">
                      {dueCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>

        {syncLabel ? (
          <Link href="/progresso#conta" className="rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs text-[var(--ink-muted)]">
            {syncLabel}
          </Link>
        ) : null}
      </aside>

      {/* Main focused column */}
      <div className="flex-1 min-w-0">
        <main className="mx-auto w-full max-w-3xl px-4 pt-5 pb-28 sm:px-6 md:py-8 md:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile bottom dock inspired by approved visual reference */}
      <nav
        aria-label="Navegação inferior"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md md:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center px-2 py-1.5">
          {LEFT_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "pressable flex flex-col items-center justify-center gap-0.5 min-h-12 rounded-2xl text-[11px] font-semibold",
                  active ? "text-[var(--accent-ink)]" : "text-[var(--ink-muted)]"
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="flex justify-center">
            <Link
              href="/scanner"
              aria-label="Escanear questão com IA"
              className={cn(
                "pressable -mt-6 inline-flex size-14 items-center justify-center rounded-full bg-[var(--accent)] text-white ring-4 ring-[var(--bg)] shadow-[var(--shadow-fab)]",
                pathname === "/scanner" && "scale-105"
              )}
            >
              <Sparkles className="size-6" aria-hidden="true" />
            </Link>
          </div>

          {RIGHT_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "pressable relative flex flex-col items-center justify-center gap-0.5 min-h-12 rounded-2xl text-[11px] font-semibold",
                  active ? "text-[var(--accent-ink)]" : "text-[var(--ink-muted)]"
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                <span>{item.label}</span>
                {item.href === "/revisao" && dueCount > 0 ? (
                  <span className="absolute top-1.5 right-3 size-2 rounded-full bg-[var(--accent-bright)]" />
                ) : null}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
