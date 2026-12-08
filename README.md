# Foco Bancário

App pessoal de estudos anti-dispersão (Next.js 16 App Router + PWA) voltado a concursos bancários Área Comercial / Escriturário (base Cesgranrio: BB, Caixa, BASA), com meta diária de 2h líquidas (`120 min`) em blocos curtos, núcleo curado embutido, Scanner multimodal de questões com IA (OpenRouter) e sincronização local-first via Supabase pessoal.

## Execução local

```bash
npm install
npm run dev
```

O app funciona **100% localmente** sem variáveis de ambiente (armazenamento `IndexedDB` com fallback `localStorage`, 18 módulos curados, 90 questões A–E e 72 flashcards).

## Variáveis de ambiente (`.env.local` / Vercel)

Veja `.env.example` para a lista completa:
- `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — opcionais localmente; ativam login pessoal e sincronização celular ↔ notebook.
- `OPENROUTER_API_KEY` e `OPENROUTER_MODEL` ativam o Scanner, “Destravar erro” e a geração de módulos. Salve a chave como segredo do servidor, fora de variáveis `NEXT_PUBLIC_*`. Use `openrouter/free` ou uma variante `:free` com suporte a texto, imagem de entrada e modo JSON. O roteador gratuito pode trocar de modelo conforme a disponibilidade. [Modelos gratuitos do OpenRouter](https://openrouter.ai/openrouter/free)
- `ALLOWED_USER_EMAILS` ou `ALLOWED_USER_IDS` — allowlist obrigatória em produção para restringir os endpoints `/api/ai/*` à sua conta pessoal.
- `AI_DAILY_LIMIT` — limite diário de requisições de IA por usuário e dia UTC, de `1` a `50` (padrão `50`). A cota do app é registrada em `ai_usage_logs`. O OpenRouter aplica sua própria cota gratuita, incluindo tentativas que falham. [Limites oficiais](https://openrouter.ai/collections/free-models/)

O Scanner envia texto e imagens ao OpenRouter para processamento. Use questões fictícias na validação e confira a política de dados do provedor escolhido antes de enviar material privado. `/api/health` indica apenas se as duas variáveis estão configuradas e o modelo segue o formato aceito. [Entradas de imagem](https://openrouter.ai/docs/guides/overview/multimodal/image-understanding)

Para fotos, o Scanner consulta o catálogo do modelo fixo antes de reservar a cota. Se o catálogo confirmar que o modelo só aceita texto, a foto fica em prévia e o Scanner oferece **Resolver só com texto**. Se a disponibilidade só for conhecida na chamada de resolução, a tentativa já terá sido registrada na cota. [Catálogo de modelos e provedores](https://openrouter.ai/docs/api/api-reference/endpoints/list-endpoints)

Com Supabase configurado, as três rotas de IA exigem confirmação da reserva pela função `reserve_ai_quota`. Na atualização, pause o acesso à IA e deixe as requisições antigas terminarem antes de aplicar a migração. Versões antigas ignoram falhas na gravação direta. Habilite a IA apenas após validar a função e encaminhar as requisições exclusivamente à versão atualizada. A migração revoga a escrita direta autenticada em `ai_usage_logs` e mantém a leitura dos próprios registros. Uma falha ou ausência da reserva bloqueia a inferência. Uma reserva confirmada conta como tentativa mesmo se a inferência falhar.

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
