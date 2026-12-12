import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { TutorRequestSchema, type TutorRequest } from "@/domain/tutor";
import type { tutorWithAi } from "@/server/openrouter-provider";

type Result = Awaited<ReturnType<typeof tutorWithAi>>;

export function useTutor() {
  const { aiAvailable, remoteAiAllowed, scopeEpoch, scopeSignal, isScopeActive,
    getAccessToken, supabaseConfigured } = useApp();
  const controller = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const unavailable = !aiAvailable ? "IA indisponível. Você pode ler e ouvir suas aulas."
    : !remoteAiAllowed ? "Confirme sua conta online para usar a IA." : "";

  useEffect(() => {
    function stop() { controller.current?.abort(); }
    scopeSignal.addEventListener("abort", stop);
    return () => {
      scopeSignal.removeEventListener("abort", stop);
      stop();
    };
  }, [scopeSignal]);

  async function ask(payload: TutorRequest): Promise<Result | undefined> {
    if (controller.current || unavailable || scopeSignal.aborted || !isScopeActive(scopeEpoch)) return;
    const input = TutorRequestSchema.safeParse(payload);
    if (!input.success) {
      setError("Confira os limites de tamanho e preencha os campos.");
      return;
    }
    const request = new AbortController();
    controller.current = request;
    const active = () => !request.signal.aborted && !scopeSignal.aborted && isScopeActive(scopeEpoch);
    setError("");
    setPending(true);
    try {
      const token = await getAccessToken();
      if (!active()) return;
      if (supabaseConfigured && !token) {
        setError("Entre novamente para usar a IA.");
        return;
      }
      const res = await fetch("/api/ai/tutor", {
        method: "POST", body: JSON.stringify(input.data), signal: request.signal,
        headers: { "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) },
      });
      const data = await res.json();
      if (!active()) return;
      if (!res.ok) setError(data.message || "Não foi possível concluir o pedido.");
      else return data;
    } catch {
      if (active()) setError("Sem resposta do Professor. Confira a conexão e tente novamente.");
    } finally {
      if (active()) setPending(false);
      controller.current = null;
    }
  }
  return { ask, disabled: Boolean(unavailable || pending), pending,
    status: unavailable || error || (pending ? "O Professor está preparando a resposta…" : "") };
}
