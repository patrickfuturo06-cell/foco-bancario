# Foco Bancário

App pessoal de estudos anti-dispersão (Next.js 16 App Router + PWA) voltado a concursos bancários Área Comercial / Escriturário (base Cesgranrio: BB, Caixa, BASA), com meta diária de 2h líquidas (`120 min`) em blocos curtos, núcleo curado embutido, Scanner multimodal de questões com IA (Gemini) e sincronização local-first via Supabase pessoal.

## Execução local

```bash
npm install
npm run dev
```

Sem variáveis de ambiente, o app usa o catálogo embarcado de 18 módulos, 90 questões e 72 cartões. O núcleo de estudo usa IndexedDB com fallback em localStorage. O acervo e o caderno pessoal exigem IndexedDB. As chamadas de IA e a sincronização de conta dependem dos serviços configurados.

## Fluxos de estudo

- **Agora** apresenta o próximo bloco ou retoma a sessão pausada. A ordem de A a E varia por questão e por sessão. As respostas usam o índice original para preservar a correção ao recarregar.
- **Estudar** reúne planejamento, editais, biblioteca e o acesso a Trilhas. O plano usa as matérias da trilha ativa. Um edital pode ser digitado ou importado de PDF com texto ou TXT. Revise todos os campos antes de confirmar. O leitor usa padrões de texto, aceita até 20 MB, 400 páginas e 1,5 milhão de caracteres e não faz OCR. Tópicos marcados medem a cobertura declarada.
- **Questões** permite filtrar o catálogo, favoritar, classificar erros e fazer simulados cronometrados. O modo prova usa as regras do edital e só inicia quando há questões distintas suficientes. A estrutura da prova não comprova origem oficial das questões. A contagem regressiva continua ao sair. O tempo líquido da prática considera a tela visível.
- **Professor** oferece conversa por aula e página, Scanner, redação por critérios, revisão falada e relatório da semana. A geração de aulas usa até 12 mil caracteres da página selecionada e exige revisão antes de salvar. O chat envia até quatro trocas anteriores da mesma fonte. Ditado e leitura dependem de suporte do navegador e das vozes instaladas. A biblioteca armazena o texto extraído e permite guardar links de videoaulas. Use uma transcrição para estudar o conteúdo do vídeo.
- **Progresso** separa o desempenho em inéditas e repetições, compara janelas de sete dias e reúne metas, desafios, tema e conta. O lembrete opcional depende do app aberto. A opção de calendário gera um arquivo de evento diário para importar e administrar na agenda.

### Persistência

As tabelas originais continuam sincronizando com a conta configurada, incluindo tempo, tentativas e módulos salvos. Biblioteca, editais, marcações, favoritos, motivos dos erros, até 20 resultados recentes, até 30 trocas por contexto, preferências do plano, lembretes e metas semanais ficam no perfil deste navegador. Limpar os dados do site apaga os itens locais. A mesclagem do visitante exige uma conta confirmada. Havendo dois simulados em andamento, conclua o da conta primeiro. O conteúdo do material só segue para o Gemini quando o usuário solicita uma operação de IA que o utilize.

## Variáveis de ambiente (`.env.local` / Vercel)

Veja `.env.example` para a lista completa:
- `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — opcionais localmente; ativam login pessoal e sincronização celular ↔ notebook.
- `GEMINI_API_KEY` e `AI_MODEL` (`gemini-2.5-flash`) — exclusivamente no servidor (nunca `NEXT_PUBLIC_*`); ativam o Scanner de questões, "Destravar erro" e geração de módulos.
- `ALLOWED_USER_EMAILS` ou `ALLOWED_USER_IDS` — allowlist obrigatória em produção para restringir os endpoints `/api/ai/*` à sua conta pessoal.
- `AI_DAILY_LIMIT` — limite diário de requisições de IA (padrão `60`), contabilizado em `ai_usage_logs`.

## Banco Supabase pessoal

1. Aplique as migrações de `supabase/migrations` em ordem de versão. Para bancos que já receberam a migração inicial, valide e aplique apenas `20261212141014_guard_study_versions_and_ai_usage.sql` antes de atualizar o app. Ela impede que uma escrita atrasada substitua uma versão mais recente e cria a função de reserva `reserve_ai_call`. Se o serviço de cota não estiver disponível, as rotas autenticadas retornam 503. Ao esgotar a cota retornam 429. O limite é diário em UTC e uma reserva é consumida mesmo se o provedor falhar. A comparação de versões ainda depende dos relógios dos dispositivos.
2. Desative cadastro público (*Enable Sign Ups = OFF*) em Authentication e crie sua conta pessoal única.

## Verificação

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```
