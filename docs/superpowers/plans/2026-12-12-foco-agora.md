# Plano de implementação · Foco

> Executar com superpowers:executing-plans na branch codex/foco-agora.

**Objetivo** — Aplicar a prévia Foco a Agora.

**Arquitetura** — AppShell compartilha navegação. NowView usa o contexto existente e estilos locais.

**Tecnologias** — Next.js, React, CSS Modules, Lucide, Vitest e Playwright.

**Especificação** — [Foco](../specs/2026-12-12-foco-agora-design.md).

## Restrições e verificação

Preservar preferências salvas, duração configurável, trilha vazia, sessão pausada e navegação sem rede. Não alterar dados na nuvem.

## 1. Navegação e página inicial

- [x] Em tests/unit/app-shell.test.tsx e tests/unit/now-view-preview.test.tsx, testar link atual, destino do Scanner e progresso acessível. Fixar o relógio do teste de singular na data da sessão.
- [x] Rodar npm test -- app-shell now-view-preview e verificar as falhas novas.
- [x] Em src/components/AppShell.tsx e NowView.tsx, montar a estrutura responsiva com as props existentes, CSS Modules e arte SVG em public/icons. Em src/domain/types.ts alterar somente o tema inicial.
- [x] Rodar npm run verify e validar tema persistido, tempos e estados alternativos. Confirmar os testes no navegador em desktop e celular, inclusive recarga offline.
- [x] Conferir o diff e registrar o resultado na branch local.

## Registro da execução

- Os novos testes identificaram a falta de indicação da rota ativa, do tema inicial e do progresso em minutos. O teste da meta diária usa o dia da sessão simulada.
- O primeiro ciclo de implementação mostrou duplicidade na lista de matérias fechada e ausência do rótulo de reforço. Ambos foram corrigidos.
- A revisão independente apontou que a ação principal devia anunciar sua duração e que a ilustração precisava ser validada pela largura decodificada. Os testes passaram após os dois ajustes.
- Verificação em 12/12/2026 com 118 testes unitários e 20 cenários de navegador aprovados, lint, TypeScript e build concluídos. Larguras verificadas de 320, 390, 768, 920 e 1366 px. O Scanner foi simulado.
