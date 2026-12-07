# Foco Bancário

App pessoal de estudos anti-dispersão (Next.js 16 App Router + PWA) voltado a concursos bancários Área Comercial / Escriturário (base Cesgranrio: BB, Caixa, BASA), com meta diária de 2h líquidas (`120 min`) em blocos curtos, núcleo curado embutido, Scanner multimodal de questões com IA (Gemini) e sincronização local-first via Supabase pessoal.

## Execução local

```bash
npm install
npm run dev
```

O app funciona **100% localmente** sem variáveis de ambiente (armazenamento `IndexedDB` com fallback `localStorage`, 18 módulos curados, 90 questões A–E e 72 flashcards).

## Variáveis de ambiente (`.env.local` / Vercel)

Veja `.env.example` para a lista completa:
- `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — opcionais localmente; ativam login pessoal e sincronização celular ↔ notebook.
- `GEMINI_API_KEY` e `AI_MODEL` (`gemini-2.5-flash`) — exclusivamente no servidor (nunca `NEXT_PUBLIC_*`); ativam o Scanner de questões, "Destravar erro" e geração de módulos.
- `ALLOWED_USER_EMAILS` ou `ALLOWED_USER_IDS` — allowlist obrigatória em produção para restringir os endpoints `/api/ai/*` à sua conta pessoal.
- `AI_DAILY_LIMIT` — limite diário de requisições de IA (padrão `60`), contabilizado em `ai_usage_logs`.

## Banco Supabase pessoal

1. Aplique `supabase/migrations/20261204120000_foco_bancario_init.sql` no seu projeto Supabase pessoal (RLS ativa nas 9 tabelas, `anon` revogado).
2. Desative cadastro público (*Enable Sign Ups = OFF*) em Authentication e crie sua conta pessoal única.

## Verificação

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```
