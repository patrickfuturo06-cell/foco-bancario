"use client";

import { useContext, type ReactNode } from "react";
import { AccountContext } from "./AuthGate";
import { BoardContext } from "./DeviceTools";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, ChartNoAxesColumn, House, ListChecks, MessagesSquare } from "lucide-react";
import styles from "./AppShell.module.css";

interface AppShellProps {
  children: ReactNode;
  focusMode?: boolean;
  dueCount?: number;
  goalLabel?: string;
}

const destinations = [
  { href: "/", label: "Agora", icon: House },
  { href: "/estudar", label: "Estudar", icon: BookOpen, child: "/trilhas" },
  { href: "/questoes", label: "Questões", icon: ListChecks, child: "/revisao" },
  { href: "/progresso", label: "Progresso", icon: ChartNoAxesColumn },
  { href: "/professor", label: "Professor", icon: MessagesSquare, child: "/scanner" },
];

export function AppShell({
  children,
  focusMode = false,
  dueCount = 0,
  goalLabel = "2h",
}: AppShellProps) {
  const account = useContext(AccountContext);
  const board = useContext(BoardContext);
  const pathname = usePathname() || "/";
  if (focusMode || pathname === "/bloco" || pathname.startsWith("/bloco/")) {
    return (
      <div className="min-h-dvh bg-[var(--bg)] text-[var(--ink)]">
        <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 sm:py-8">{children}</main>
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>
          <svg viewBox="0 0 36 36" width="35" height="35" fill="currentColor" aria-hidden="true">
            <path d="M2 7L16 12V33L2 27ZM19 12L34 6V14L19 20ZM19 23L30 18V25L19 31ZM7 5L17 1L28 5L17 9Z" />
          </svg>
          Foco Bancário
        </Link>
        <span className={styles.goal}>{board.length>13?board.slice(0,12)+"…":board} · {goalLabel}/dia{account && <> · <Link className="underline underline-offset-2" href={account === "Entrar" ? "/login?next=" + encodeURIComponent(pathname) : "/progresso#conta"}>{account}</Link></>}</span>
        <nav className={styles.nav} aria-label="Navegação principal">
          {destinations.map(({ href, label, icon: Icon, child }) => (
            <Link
              key={href}
              href={href}
              className={href === "/professor" ? styles.scanner : undefined}
              aria-current={pathname === href || pathname === child ? "page" : undefined}
            >
              <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
              <span>{label}</span>
              {href === "/professor" && <span>Professor IA</span>}
              {href === "/questoes" && dueCount > 0 && <small title="Revisões pendentes">{dueCount}</small>}
            </Link>
          ))}
        </nav>
      </header>
      <main className={pathname === "/" ? undefined : styles.secondary}>{children}</main>
    </div>
  );
}
