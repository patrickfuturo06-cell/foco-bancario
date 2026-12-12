# Plano do preparatório

> Executar com superpowers:subagent-driven-development. Especificação em ../specs/2026-12-12-preparatorio-design.md.

Objetivo de cobrir as quatro etapas aprovadas com Next, React, IndexedDB, Supabase e Gemini. Limites de entrega local e dados fictícios de teste. Conferir isolamento por perfil, disponibilidade offline, prazos vencidos, ausência de material e retomada.

- [ ] Motor. Em src/domain/study-engine.ts, src/components/FocusBlockRunner.tsx e testes próprios, reproduzir repetição e antecipação, corrigir o ciclo, preservar índices originais e validar retomada.
- [ ] Banco. Em src/app/questoes e src/domain/practice.ts testar filtros, pontuação e tempo antes de integrar caderno, simulados, favoritos e histórico com recordAttempt.
- [ ] Professor. Em src/app/professor e src/app/api/ai/tutor validar contrato, histórico, anexos, material gerado, redação e áudio com testes sem credenciais.
- [ ] Integração. Em src/app/estudar, src/domain/planner.ts e src/components criar cadastro, leitura local de PDF, calendário, mapa, alertas e progresso. Validar por testes determinísticos, tela de 320 a 1366 px e revisão dos estados vazios.
- [ ] Rodar npm run verify e npm run test:e2e. Comparar simulações ao diagnóstico inicial, revisar diff, documentar limites e manter branch local.
