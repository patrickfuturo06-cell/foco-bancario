"use client";

import { createContext, useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "./AppProvider";

export const AccountContext = createContext("");

export function AuthGate({ children }: { children: ReactNode }) {
  const { ready, user, guestMode, supabaseConfigured, accountConfirmed, syncStatus } = useApp();
  const path = usePathname();
  const router = useRouter();
  const gated = supabaseConfigured && path !== "/login" && path !== "/progresso" && !user && !guestMode;
  useEffect(() => {
    if (!ready || !gated || location.pathname !== path) return;
    const target = path + location.search + location.hash;
    router.replace(target === "/" ? "/login" : "/login?next=" + encodeURIComponent(target));
  }, [ready, gated, router, path]);

  if (gated) return <main className="grid min-h-dvh place-items-center" role="status">Abrindo seus estudos…</main>;
  const account = !supabaseConfigured ? "" : !user ? "Entrar" :
    !accountConfirmed || syncStatus.state === "offline" ? "Offline" :
    syncStatus.state === "syncing" ? "Sincronizando" :
    syncStatus.state === "error" || syncStatus.pendingCount ? "Pendente" : "Conta";
  return <AccountContext.Provider value={account}>{children}</AccountContext.Provider>;
}
