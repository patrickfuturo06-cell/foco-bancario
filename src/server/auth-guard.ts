import type { SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { createServerSupabaseClient, getSupabaseConfig } from "@/sync/supabase-client";

export type AuthGuardResult =
  | {
      ok: true;
      userId: string;
      email: string | null;
      mode: "supabase" | "local-dev";
      supabase?: SupabaseClient;
    }
  | {
      ok: false;
      status: 401 | 403;
      code: "UNAUTHORIZED" | "FORBIDDEN" | "ALLOWLIST_NOT_CONFIGURED";
      message: string;
    };

function parseCsvEnv(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export async function authorizeAiRequest(request: NextRequest): Promise<AuthGuardResult> {
  const cfg = getSupabaseConfig();
  const isProd = process.env.NODE_ENV === "production";

  if (!cfg) {
    if (isProd) {
      return {
        ok: false,
        status: 401,
        code: "UNAUTHORIZED",
        message: "Autenticação pessoal obrigatória em produção.",
      };
    }
    return {
      ok: true,
      userId: "local-dev",
      email: "local@dev",
      mode: "local-dev",
    };
  }

  const supabase = createServerSupabaseClient(request);
  if (!supabase) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Sessão indisponível.",
    };
  }

  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Faça login com sua conta pessoal para usar a IA.",
    };
  }

  const allowedEmails = parseCsvEnv(process.env.ALLOWED_USER_EMAILS);
  const allowedIds = parseCsvEnv(process.env.ALLOWED_USER_IDS);
  const hasAllowlist = allowedEmails.length > 0 || allowedIds.length > 0;

  if (!hasAllowlist && isProd) {
    return {
      ok: false,
      status: 403,
      code: "ALLOWLIST_NOT_CONFIGURED",
      message: "Allowlist de usuário não configurada no servidor.",
    };
  }

  if (hasAllowlist) {
    const userEmail = data.user.email?.trim().toLowerCase() ?? "";
    const userId = data.user.id.trim().toLowerCase();
    const allowed =
      (userEmail && allowedEmails.includes(userEmail)) || allowedIds.includes(userId);
    if (!allowed) {
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN",
        message: "Esta conta não tem autorização para consumir a cota de IA.",
      };
    }
  }

  return {
    ok: true,
    userId: data.user.id,
    email: data.user.email ?? null,
    mode: "supabase",
    supabase,
  };
}
