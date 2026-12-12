import { expect, test } from "@playwright/test";

test("edital em PDF, plano, caderno e modo prova usam o mesmo concurso", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(
    "<main><p>Banca: FGV</p><p>Data da prova: 12/10/2035</p><p>Português - 3 questões - peso 2</p><p>1. Concordância verbal</p></main>",
  );
  const buffer = await page.pdf();
  await page.goto("/estudar?aba=edital");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "Concurso de teste.pdf", mimeType: "application/pdf", buffer });
  await expect(page.getByLabel("Nome do concurso")).toHaveValue("Concurso de teste");
  await expect(page.getByLabel("Data da prova")).toHaveValue("2035-10-12");
  await expect(page.getByRole("textbox", { name: /Tópico 1/ })).toHaveValue("Concordância verbal");
  await page.getByRole("button", { name: /Confirmar edital/ }).click();
  await expect(page.getByRole("heading", { name: "Concurso de teste" })).toBeVisible();
  await page.getByText(/Língua Portuguesa · 0\/1/).click();
  await page.getByLabel(/Concordância verbal/).check();
  await expect(page.getByText("Progresso salvo neste aparelho.")).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Língua Portuguesa · 1\/1/)).toBeVisible();
  await page.getByRole("button", { name: "5 minutos", exact: true }).click();
  await page.getByRole("button", { name: "Treinar 5 min" }).click();
  await expect(page.getByLabel("Duração em minutos")).toHaveValue("5");
  await page
    .locator("select")
    .filter({ has: page.locator('option:text-is("Modo prova")') })
    .selectOption({ label: "Modo prova" });
  await expect(page.getByRole("heading", { name: "Concurso de teste" })).toBeVisible();
  await page.getByRole("button", { name: "Iniciar simulado" }).click();
  await expect(page.getByRole("heading", { name: "Questão 1 de 3" })).toBeVisible();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Marcar dúvida" }).click();
  await page.reload();
  await expect(page.getByRole("radio").first()).toBeChecked();
  await page.getByRole("button", { name: "Finalizar" }).click();
  await page.getByRole("button", { name: "Confirmar entrega" }).click();
  await expect(page.getByRole("heading", { name: "Resultado" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("resultado.png"), fullPage: true });
  await page.goto("/estudar?aba=biblioteca");
  await page.locator("summary").filter({ hasText: "Concurso de teste" }).click();
  await page.getByRole("link", { name: /Estudar com o Professor/ }).click();
  await expect(page.getByLabel("Material de estudo")).toHaveValue(/^doc-/);
  expect(errors).toEqual([]);
});

test("navegação e leitura em tela estreita", async ({ page }, info) => {
  if (info.project.name === "mobile-chrome") await page.setViewportSize({ width: 320, height: 680 });
  for (const [url, slug] of [
    ["/", "agora"],
    ["/estudar", "plano"],
    ["/estudar?aba=edital", "edital"],
    ["/estudar?aba=biblioteca", "biblioteca"],
    ["/questoes", "questoes"],
    ["/professor", "professor"],
    ["/progresso", "progresso"],
  ]) {
    await page.goto(url);
    await expect(page.locator("main h1").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: info.outputPath(slug + ".png"), fullPage: true });
    const overflow = await page.locator("main").evaluate((main) =>
      Array.from(main.querySelectorAll("input,button,select,a,section,h1,h2"))
        .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
        .map((el) => el.outerHTML.slice(0, 100)),
    );
    expect(overflow, url).toEqual([]);
  }
});

test("conversa por aula e metas pessoais permanecem neste perfil", async ({ page }) => {
  await page.route("**/api/health", (route) =>
    route.fulfill({ json: { ok: true, features: { aiConfigured: true } } }),
  );
  await page.route("**/api/ai/tutor", (route) =>
    route.fulfill({ json: { answer: "Exemplo da aula de teste." } }),
  );
  await page.goto("/professor");
  await page.getByLabel("Sua pergunta").fill("Explique o conceito.");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText("Exemplo da aula de teste.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Exemplo da aula de teste.")).toBeVisible();
  await page.getByRole("button", { name: "Limpar conversa" }).click();
  await page.goto("/progresso");
  await page.getByText("Metas e lembretes").click();
  await page.getByLabel("Meta de 7 dias").selectOption("120");
  await page.getByLabel("Questões diferentes em 7 dias").selectOption("10");
  await page.reload();
  await expect(page.getByText(/0 de 120 min ·/)).toBeVisible();
  await expect(page.getByText(/0 de 10 questões diferentes/)).toBeVisible();
  await page.getByRole("link", { name: "Relatório semanal" }).click();
  await expect(page.getByRole("button", { name: "Analisar semana com IA" })).toBeDisabled();
});

test("duas abas do mesmo perfil acompanham a prova e as respostas", async ({ page, context }) => {
  await page.goto("/questoes?min=5");
  const other = await context.newPage();
  await other.goto("/questoes");
  await expect(other.getByRole("button", { name: "Favoritar" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Iniciar simulado" }).click();
  await page.getByRole("radio").first().check();
  await expect(other.getByRole("radio").first()).toBeChecked();
  await other.getByRole("button", { name: "Marcar dúvida" }).click();
  await expect(page.getByRole("button", { name: "Marcar dúvida" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.reload();
  await expect(page.getByRole("radio").first()).toBeChecked();
  await other.close();
});
