# Plano do preparatório

> Executar com superpowers:subagent-driven-development. Especificação em ../specs/2026-12-12-preparatorio-design.md.

Objetivo de cobrir as quatro etapas aprovadas com Next, React, IndexedDB, Supabase e Gemini. Limites de entrega local e dados fictícios de teste. Conferir isolamento por perfil, disponibilidade offline, prazos vencidos, ausência de material e retomada.

- [x] Motor. Em src/domain/study-engine.ts, src/components/FocusBlockRunner.tsx e testes próprios, reproduzir repetição e antecipação, corrigir o ciclo, preservar índices originais e validar retomada.
- [x] Banco. Em src/app/questoes e src/domain/practice.ts testar filtros, pontuação e tempo antes de integrar caderno, simulados, favoritos e histórico com recordAttempt.
- [x] Professor. Em src/app/professor e src/app/api/ai/tutor validar contrato, histórico, anexos, material gerado, redação e áudio com testes sem credenciais.
- [x] Integração. Em src/app/estudar, src/domain/planner.ts e src/components criar cadastro, leitura local de PDF, calendário, mapa, alertas e progresso. Validar por testes determinísticos, tela de 320 a 1366 px e revisão dos estados vazios.
- [x] Rodar npm run verify e npm run test:e2e. Comparar simulações ao diagnóstico inicial, revisar diff, documentar limites e manter branch local.

## Validação local de 12/12/2026

- npm run verify passou com 168 testes e build. Os 28 testes em Chrome desktop e celular emulado passaram, inclusive a prova aberta em duas abas, o PDF de teste e a retomada offline preparada. A inspeção complementar usou 320, 390 e 1366 px, além da suíte em 1440 px.
- Em três cenários de 60 blocos do diagnóstico, o motor percorreu 18 módulos e 90 questões em cada cenário, sem exibir cartões futuros. O catálogo continua autoral. A variação do gabarito ocorre na apresentação.
- A revisão levou a corrigir a rotação sob pesos extremos, classificação no limite de nota decimal, persistência de conversas, migração do visitante, gravação do simulado em abas e revalidação dos cartões na retomada.
- As duas migrações foram aplicadas em PGlite isolado com identidade fictícia. Conferidos atraso de edição, sessão concluída, exclusão, limite e permissões de acesso à cota. A instância usa uma conexão. Verificar concorrência entre conexões em homologação.
- O README descreve o armazenamento do navegador, a ordem das migrações e as dependências. O banco remoto, os serviços de IA reais e a produção ficaram fora da execução.
