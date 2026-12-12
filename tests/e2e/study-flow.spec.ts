import { expect, test } from "@playwright/test";

test("fluxo principal anti-dispersão: Agora -> Modo Foco (sem nav) -> pausa/reload -> conclusão", async ({
  page,
}, testInfo) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  const tag = testInfo.project.name;

  await page.goto("/");
  await expect(page.getByRole("heading", { name: /seu foco de hoje/i })).toBeVisible();
  await expect(page.getByRole("button", { name: "Começar · 20 min" })).toBeVisible();

  await expect(page.locator("html")).toHaveClass(/dark/);
  const illustration = page.locator('img[src="/icons/banco-foco.svg"]');
  await expect.poll(() => illustration.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole("link", { name: "Agora" })).toHaveAttribute("aria-current", "page");

  // Check zero horizontal overflow on Home
  const overflowHome = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
  );
  expect(overflowHome).toBe(false);

  await page.screenshot({ path: testInfo.outputPath(`${tag}-01-agora-dark.png`), fullPage: true });

  // Start a quick 15-min block
  await page.getByRole("button", { name: /bloco rápido/i }).click();
  await expect(page).toHaveURL(/\/bloco(\?id=.+|\/.+)/);

  // Focus Mode MUST hide navigation and scanner FAB
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /escanear questão/i })).toHaveCount(0);

  await page.screenshot({ path: testInfo.outputPath(`${tag}-02-foco-teoria.png`), fullPage: true });

  // Walk through micro-theory cards to reach Questions
  for (let i = 0; i < 4; i++) {
    const goQuestions = page.getByRole("button", { name: /ir para questões/i });
    if (await goQuestions.isVisible()) {
      await goQuestions.click();
      break;
    }
    await page.getByRole("button", { name: /próximo cartão/i }).click();
  }

  await expect(page.getByText(/questão estilo cesgranrio/i)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath(`${tag}-03-foco-questao.png`), fullPage: true });

  // Reload mid-block and confirm exact stage recovery
  await page.reload();
  await expect(page.getByText(/questão estilo cesgranrio/i)).toBeVisible();

  // Answer all 3 questions in the 15-min block
  for (let i = 0; i < 3; i++) {
    const optionButtons = page.locator("main button").filter({ hasText: /^[A-E]/ });
    await optionButtons.first().click();
    await page.getByRole("button", { name: /confirmar resposta/i }).click();
    const nextBtn = page.getByRole("button", { name: /próxima questão|ir para revisão/i });
    await nextBtn.click();
  }

  // Rate all 3 flashcards
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: /mostrar resposta/i }).click();
    await page.getByRole("button", { name: /dominei/i }).click();
  }

  await expect(page.getByRole("heading", { name: /bloco concluído/i })).toBeVisible();
  await page.getByRole("button", { name: /voltar para agora/i }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByText(/1 bloco concluído/i)).toBeVisible();

  expect(consoleErrors).toEqual([]);
});
