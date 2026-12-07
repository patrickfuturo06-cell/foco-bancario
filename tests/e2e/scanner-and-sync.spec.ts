import { expect, test } from "@playwright/test";
import path from "path";

const SCREENSHOT_DIR =
  "C:/Users/patri/.gemini/antigravity/brain/e3a20584-e53e-4880-97ad-0ba98985a4ca/scratch/screenshots";

test("scanner IA (mock) + salvar na revisão + trilhas custom + progresso claro/escuro", async ({
  page,
}, testInfo) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  const tag = testInfo.project.name;

  // Mock /api/health to simulate AI available and /api/ai/solve-question for end-to-end Scanner flow
  await page.route("**/api/health", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        timestamp: new Date().toISOString(),
        features: { supabaseConfigured: false, aiConfigured: true, allowlistConfigured: false },
      }),
    });
  });

  await page.route("**/api/ai/solve-question", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        extractedQuestion: "Calcule o montante de R$ 1.000,00 a 10% a.m. por 2 meses em juros compostos.",
        directAnswer: "R$ 1.210,00",
        confidence: "alta",
        steps: [
          "Fórmula: M = C × (1 + i)^n",
          "M = 1.000 × (1,10)² = 1.000 × 1,21 = R$ 1.210,00",
        ],
        trapOrRule: "Em juros compostos, a taxa incide sobre o montante acumulado (não some 10% + 10%).",
        suggestedFlashcard: {
          front: "Qual a fórmula do montante em juros compostos?",
          back: "M = C × (1 + i)^n",
        },
      }),
    });
  });

  // 1. Scanner screen
  await page.goto("/scanner");
  await expect(page.getByRole("heading", { name: /escaneie sua questão/i })).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${tag}-04-scanner.png`), fullPage: true });

  await page.getByLabel(/enunciado ou dúvida/i).fill("Montante de 1000 a 10% a.m. por 2 meses");
  await page.getByRole("button", { name: /resolver passo a passo/i }).click();
  await expect(page.getByText("R$ 1.210,00", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /salvar na revisão/i }).click();
  await expect(page.getByText(/salvo na revisão espaçada/i)).toBeVisible();

  // 2. Revisão receives the saved Scanner flashcard
  await page.goto("/revisao");
  await expect(page.getByText(/qual a fórmula do montante em juros compostos/i)).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${tag}-05-revisao.png`), fullPage: true });

  // 3. Trilhas screen + create and delete custom track
  await page.goto("/trilhas");
  await expect(page.getByText("Conhecimentos Bancários")).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${tag}-06-trilhas.png`), fullPage: true });

  await page.getByRole("button", { name: /nova trilha/i }).click();
  await page.getByLabel(/nome da trilha/i).fill("BASA Teste");
  await page.getByLabel(/matérias/i).fill("Conhecimentos Bancários, Português");
  await page.getByRole("button", { name: /criar trilha/i }).click();
  await expect(page.getByRole("button", { name: "BASA Teste", exact: true })).toBeVisible();
  await page.getByRole("button", { name: /excluir trilha basa teste/i }).click();
  await expect(page.getByRole("button", { name: "BASA Teste", exact: true })).toHaveCount(0);

  // 4. Progresso screen + dark theme toggle check
  await page.goto("/progresso");
  await expect(page.getByRole("heading", { name: /progresso e ajustes/i })).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${tag}-07-progresso-light.png`), fullPage: true });

  await page.getByRole("button", { name: /^escuro$/i }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${tag}-08-progresso-dark.png`), fullPage: true });

  const overflowDark = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
  );
  expect(overflowDark).toBe(false);
  expect(consoleErrors).toEqual([]);
});
