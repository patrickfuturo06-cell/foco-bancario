# Plano de implementação · Foco

> Executar com superpowers:executing-plans na branch codex/foco-agora.

**Objetivo** — Aplicar a prévia Foco a Agora.  
**Arquitetura** — AppShell compartilha navegação. NowView usa o contexto existente e estilos locais.  
**Tecnologias** — Next.js, React, CSS Modules, Lucide, Vitest e Playwright.  
**Especificação** — [Foco](../specs/2026-12-12-foco-agora-design.md).

## Restrições e verificação

Preservar preferências salvas, duração configurável, trilha vazia, sessão pausada e navegação sem rede. Não alterar dados na nuvem.

## 1. Navegação e página inicial

- [ ] Em tests/unit/app-shell.test.tsx e tests/unit/now-view-preview.test.tsx, testar link atual, destino do Scanner e progresso acessível. Fixar o relógio do teste de singular na data da sessão.
- [ ] Rodar npm test -- app-shell now-view-preview e verificar as falhas novas.
- [ ] Em src/components/AppShell.tsx e NowView.tsx, montar a estrutura responsiva com as props existentes, CSS Modules e arte SVG em public/icons. Em src/domain/types.ts alterar somente o tema inicial.
- [ ] Rodar npm run verify e validar tema persistido, tempos e estados alternativos. Confirmar os testes no navegador em desktop e celular, inclusive recarga offline.
- [ ] Conferir o diff e registrar o resultado na branch local.
