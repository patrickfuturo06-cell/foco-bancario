"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { Button } from "@/components/ui/primitives";
import { loginDestination } from "@/domain/login-path";

export default function LoginPage() {
  return <Suspense><Login /></Suspense>;
}

function Login() {
  const { ready, user, signIn, enterGuestMode, guestMode, supabaseConfigured, authNotice } = useApp();
  const router = useRouter();
  const next = loginDestination(useSearchParams().get("next"));
  const [show, setShow] = useState(false);
  const [pending, setPending] = useState(false);
  const [local, setLocal] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (ready && (user || (local && guestMode) || !supabaseConfigured)) router.replace(next);
  }, [ready, user, local, guestMode, supabaseConfigured, router, next]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending || local) return;
    const form = new FormData(event.currentTarget);
    setError("");
    setPending(true);
    try {
      const res = await signIn(String(form.get("email")).trim(), String(form.get("password")));
      if (!res.ok) setError(res.error || "Não foi possível entrar.");
    } catch {
      setError("Confira sua conexão e tente novamente.");
    } finally {
      setPending(false);
    }
  }

  const field = "mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-base font-normal";
  return <main className="mx-auto flex min-h-dvh max-w-[27rem] flex-col justify-center px-6 py-10 text-[var(--ink)]">
    <div className="mb-10 flex items-center gap-3 font-extrabold">
      <svg viewBox="0 0 36 36" width="34" height="34" fill="var(--accent-bright)" aria-hidden="true">
        <path d="M2 7L16 12V33L2 27ZM19 12L34 6V14L19 20ZM19 23L30 18V25L19 31ZM7 5L17 1L28 5L17 9Z" />
      </svg>Foco Bancário
    </div>
    <h1 className="text-3xl font-extrabold tracking-tight">Retome seus estudos</h1>
    <p className="mb-7 mt-3 text-[var(--ink-muted)]">Entre para sincronizar seu progresso e estudar com o Professor.</p>
    <form onSubmit={submit} className="grid gap-5 text-sm font-semibold">
      <label>E-mail<input className={field} name="email" type="email" autoComplete="username" required /></label>
      <div className="relative">
        <label>Senha<input className={field+" pr-14"} name="password" type={show ? "text" : "password"} autoComplete="current-password" required /></label>
        <button type="button" onClick={() => setShow(!show)} className="absolute bottom-0 right-0 grid size-12 place-items-center" aria-label={show ? "Ocultar senha" : "Mostrar senha"}>
          {show ? <EyeOff size={19}/> : <Eye size={19}/>}
        </button>
      </div>
      {(error || authNotice) && <p role="alert">{error || authNotice}</p>}
      <Button type="submit" size="lg" disabled={!ready || pending || local || !!user}>{pending ? "Entrando…" : "Entrar"}</Button>
    </form>
    <Button variant="secondary" className="mt-3" disabled={!ready || pending || local || !!user}
      onClick={() => { enterGuestMode(); setLocal(true); }}>Continuar sem conta</Button>
    <p className="mt-3 text-center text-xs text-[var(--ink-muted)]">Sem conta, seu progresso fica neste navegador.</p>
  </main>;
}
