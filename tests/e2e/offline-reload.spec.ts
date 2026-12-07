import { expect, test } from "@playwright/test";

test("recarga totalmente offline com shell/cache preparado mantém o bloco acessível e salva progresso local", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /seu foco de hoje/i })).toBeVisible();

  // Garante Service Worker ativo e controlador da página após visita inicial ao shell
  await page.evaluate(async () => {
    if ("serviceWorker" in navigator) {
      await navigator.serviceWorker.ready;
    }
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: /seu foco de hoje/i })).toBeVisible();

  // Inicia bloco rápido enquanto ainda online para cachear também /bloco e seus chunks no SW
  await page.getByRole("button", { name: /bloco rápido/i }).click();
  await expect(page).toHaveURL(/\/bloco\?id=/);
  await expect(page.getByRole("button", { name: /próximo cartão|ir para questões|confirmar resposta/i })).toBeVisible();

  // Visita /progresso uma vez online para cachear sua rota/chunks no SW caso recarregada offline
  const blockUrl = page.url();
  await page.goto("/progresso");
  await expect(page.getByRole("heading", { name: /progresso e ajustes/i })).toBeVisible();
  await page.goto(blockUrl);
  await expect(page.getByRole("button", { name: /próximo cartão|ir para questões|confirmar resposta/i })).toBeVisible();

  // Agora desconecta totalmente a rede do navegador e recarrega /bloco?id=... offline
  await context.setOffline(true);
  await page.reload();

  // Shell cacheado + leitura local permitem continuar estudando offline sem erro fatal
  await expect(page.getByRole("button", { name: /próximo cartão|ir para questões|confirmar resposta/i })).toBeVisible();

  for (let i = 0; i < 4; i++) {
    const goQuestions = page.getByRole("button", { name: /ir para questões/i });
    if (await goQuestions.isVisible()) {
      await goQuestions.click();
      break;
    }
    await page.getByRole("button", { name: /próximo cartão/i }).click();
  }

  await expect(page.getByText(/questão estilo cesgranrio/i)).toBeVisible();
  const optionButtons = page.locator("main button").filter({ hasText: /^[A-E]/ });
  await optionButtons.first().click();
  await page.getByRole("button", { name: /confirmar resposta/i }).click();
  await expect(page.getByRole("button", { name: /próxima questão|ir para revisão/i })).toBeVisible();

  // Nova recarga ainda offline preserva resposta confirmada no armazenamento local
  await page.reload();
  await expect(page.getByRole("button", { name: /próxima questão|ir para revisão/i })).toBeVisible();

  await context.setOffline(false);
});
