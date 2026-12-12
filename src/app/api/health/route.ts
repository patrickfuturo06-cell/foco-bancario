import { isAiConfigured } from "@/server/openrouter-provider";
import { NextResponse } from "next/server";

export async function GET() {
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
  );
  const aiConfigured = isAiConfigured();
  const allowlistConfigured = Boolean(
    process.env.ALLOWED_USER_EMAILS?.trim() || process.env.ALLOWED_USER_IDS?.trim()
  );

  return NextResponse.json(
    {
      ok: true,
      timestamp: new Date().toISOString(),
      features: {
        supabaseConfigured,
        aiConfigured,
        allowlistConfigured,
      },
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
