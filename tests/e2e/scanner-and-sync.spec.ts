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

test("foto indisponível mantém a prévia e permite prosseguir só com texto", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/api/health", (route) => route.fulfill({
    json: { ok: true, features: { aiConfigured: true, supabaseConfigured: false } },
  }));
  await page.route("**/api/ai/solve-question", async (route) => {
    requests.push(route.request().postData() ?? "");
    if (requests.length === 1) {
      await route.fulfill({
        status: 422,
        json: {
          code: "AI_IMAGE_UNAVAILABLE",
          message: "A configuração atual da IA não conseguiu receber a foto. Digite ou cole o enunciado para resolver só com texto.",
        },
      });
      return;
    }
    await route.fulfill({
      json: {
        extractedQuestion: "Quanto é dois mais dois?",
        directAnswer: "Quatro",
        confidence: "alta",
        steps: ["Some duas unidades a duas."],
        trapOrRule: "Conte a partir do primeiro total.",
        suggestedFlashcard: { front: "Quanto é 2 + 2?", back: "Quatro" },
      },
    });
  });

  await page.goto("/scanner");
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 80;
    canvas.height = 32;
    canvas.getContext("2d")?.fillText("2 + 2", 10, 20);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await expect(page.getByRole("button", { name: "Resolver passo a passo" })).toBeEnabled();
  await page.getByLabel("Selecionar foto da questão").setInputFiles({
    name: "questao-ficticia.png", mimeType: "image/png", buffer: Buffer.from(png, "base64"),
  });
  const photo = page.getByAltText("Prévia da questão capturada");
  await expect(photo).toBeVisible();
  await page.getByRole("button", { name: "Resolver passo a passo" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("não conseguiu receber a foto");
  await expect(photo).toBeVisible();
  const solveText = page.getByRole("button", { name: "Resolver só com texto" });
  await expect(solveText).toBeDisabled();
  expect(requests).toHaveLength(1);

  await page.getByLabel(/enunciado ou dúvida/i).fill("Quanto é dois mais dois?");
  await solveText.click();
  await expect(page.getByText("Quatro", { exact: true })).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[0]).toContain('name="image"; filename=');
  expect(requests[1]).toContain("Quanto é dois mais dois?");
  expect(requests[1]).not.toContain('name="image"');
});

for (const replacement of ["antes", "depois"] as const) {
  test(`envia a foto B colada ${replacement} da recusa da foto A`, async ({ page }) => {
    let releaseFirst = () => {};
    const firstResponse = new Promise<void>((resolve) => { releaseFirst = resolve; });
    const uploadedImages: string[] = [];
    await page.route("**/api/health", (route) => route.fulfill({
      json: { ok: true, features: { aiConfigured: true, supabaseConfigured: false } },
    }));
    await page.route("**/api/ai/solve-question", async (route) => {
      const request = route.request();
      const form = await new Response(Uint8Array.from(request.postDataBuffer() ?? []), {
        headers: { "content-type": request.headers()["content-type"] },
      }).formData();
      const image = form.get("image");
      uploadedImages.push(image instanceof Blob ? Buffer.from(await image.arrayBuffer()).toString("base64") : "");
      if (uploadedImages.length === 1) {
        await firstResponse;
        await route.fulfill({
          status: 422,
          json: { code: "AI_IMAGE_UNAVAILABLE", message: "A foto A foi recusada." },
        });
        return;
      }
      await route.fulfill({
        json: {
          extractedQuestion: "Quanto é três mais três?",
          directAnswer: "Seis",
          confidence: "alta",
          steps: ["Some três unidades a três."],
          trapOrRule: "Conte a partir do primeiro total.",
          suggestedFlashcard: { front: "Quanto é 3 + 3?", back: "Seis" },
        },
      });
    });

    try {
      await page.goto("/scanner");
      const firstPhoto = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 80;
        canvas.height = 32;
        canvas.getContext("2d")?.fillText("2 + 2", 10, 20);
        return canvas.toDataURL("image/png").split(",")[1];
      });
      await expect(page.getByRole("button", { name: "Resolver passo a passo" })).toBeEnabled();
      await page.getByLabel("Selecionar foto da questão").setInputFiles({
        name: "foto-a.png", mimeType: "image/png", buffer: Buffer.from(firstPhoto, "base64"),
      });
      await expect(page.getByText(/80×32/)).toBeVisible();
      const solve = page.getByRole("button", { name: "Resolver passo a passo" });
      const photoAlert = page.locator("form").getByRole("alert");
      await solve.click();
      await expect.poll(() => uploadedImages.length).toBe(1);

      if (replacement === "depois") {
        releaseFirst();
        await expect(photoAlert).toHaveText("A foto A foi recusada.");
        await expect(page.getByRole("button", { name: "Resolver só com texto" })).toBeDisabled();
      } else {
        await page.getByRole("button", { name: "Remover imagem" }).click();
      }

      await page.evaluate(async () => {
        const canvas = document.createElement("canvas");
        canvas.width = 96;
        canvas.height = 32;
        canvas.getContext("2d")?.fillText("3 + 3", 10, 20);
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((value) => value ? resolve(value) : reject(new Error("PNG vazio")), "image/png");
        });
        const data = new DataTransfer();
        data.items.add(new File([blob], "foto-b.png", { type: "image/png" }));
        window.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, cancelable: true }));
      });
      await expect(page.getByText(/96×32/)).toBeVisible();
      releaseFirst();

      await expect(solve).toBeEnabled();
      await expect(photoAlert).toHaveCount(0);
      await expect(page.getByLabel(/enunciado ou dúvida/i)).toHaveValue("");
      expect(uploadedImages).toHaveLength(1);
      await solve.click();
      await expect(page.getByText("Seis", { exact: true })).toBeVisible();
      expect(uploadedImages).toHaveLength(2);
      const widths = await page.evaluate(async (images) =>
        Promise.all(images.map(async (encoded) => {
          const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
          const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/jpeg" }));
          const width = bitmap.width;
          bitmap.close();
          return width;
        })), uploadedImages);
      expect(widths).toEqual([80, 96]);
    } finally {
      releaseFirst();
    }
  });
}

const pendingDraftCases = [
  {
    name: "mantém enunciado e observação editados",
    textEdits: ["Quanto é três mais três?"],
    notesEdit: "Mudança de raciocínio",
    expectedText: "Quanto é três mais três?",
    expectedNotes: "Mudança de raciocínio",
  },
  {
    name: "limpa somente o enunciado enviado quando a observação muda",
    textEdits: [],
    notesEdit: "Nova observação",
    expectedText: "",
    expectedNotes: "Nova observação",
  },
  {
    name: "mantém um campo editado que voltou ao valor enviado",
    textEdits: ["Rascunho intermediário", "Quanto é dois mais dois?"],
    notesEdit: undefined,
    expectedText: "Quanto é dois mais dois?",
    expectedNotes: "",
  },
];

for (const draft of pendingDraftCases) {
  test(`sucesso tardio ${draft.name}`, async ({ page }) => {
    const requests: { text: FormDataEntryValue | null; notes: FormDataEntryValue | null }[] = [];
    let resolveResponse = () => {};
    const responseGate = new Promise<void>((resolve) => { resolveResponse = resolve; });
    await page.route("**/api/health", (route) => route.fulfill({
      json: { ok: true, features: { aiConfigured: true, supabaseConfigured: false } },
    }));
    await page.route("**/api/ai/solve-question", async (route) => {
      const request = route.request();
      const form = await new Response(Uint8Array.from(request.postDataBuffer() ?? []), {
        headers: { "content-type": request.headers()["content-type"] },
      }).formData();
      requests.push({ text: form.get("text"), notes: form.get("notes") });
      await responseGate;
      await route.fulfill({
        json: {
          extractedQuestion: "Quanto é dois mais dois?",
          directAnswer: "Quatro",
          confidence: "alta",
          steps: ["Some duas unidades a duas."],
          trapOrRule: "Conte a partir do primeiro total.",
          suggestedFlashcard: { front: "Quanto é 2 + 2?", back: "Quatro" },
        },
      });
    });

    try {
      await page.goto("/scanner");
      const solve = page.getByRole("button", { name: "Resolver passo a passo" });
      await expect(solve).toBeEnabled();
      const question = page.getByLabel(/enunciado ou dúvida/i);
      const notes = page.getByLabel(/onde travou/i);
      await question.fill("Quanto é dois mais dois?");
      await notes.fill("Observação enviada");
      await solve.click();
      await expect.poll(() => requests).toEqual([
        { text: "Quanto é dois mais dois?", notes: "Observação enviada" },
      ]);
      for (const edit of draft.textEdits) await question.fill(edit);
      if (draft.notesEdit !== undefined) await notes.fill(draft.notesEdit);
      resolveResponse();

      await expect(page.getByText("Quatro", { exact: true })).toBeVisible();
      await expect(question).toHaveValue(draft.expectedText);
      await expect(notes).toHaveValue(draft.expectedNotes);
      expect(requests).toHaveLength(1);
    } finally {
      resolveResponse();
    }
  });
}

test("conta-link: aviso offline do Scanner oferece Entrar na conta e leva ao cartão da conta", async ({ page }) => {
  await page.route("**/api/health", (route) => route.fulfill({
    json: {
      ok: true,
      features: { aiConfigured: true, supabaseConfigured: true, allowlistConfigured: false },
    },
  }));
  // URL fictícia e sem resolução: nenhuma chamada real a serviço externo.
  await page.route("https://example.invalid/**", (route) => route.abort());

  await page.goto("/scanner");
  await expect(page.getByText(/ia indisponível no modo offline ou somente local/i)).toBeVisible();
  const link = page.getByRole("link", { name: /entrar na conta/i });
  await expect(link).toHaveAttribute("href", "/progresso#conta");
  await link.click();
  await expect(page).toHaveURL(/\/progresso#conta$/);
  await expect(page.locator("#conta")).toBeVisible();
  await expect(page.locator("#conta").getByRole("heading", { name: /sincronização celular ↔ pc/i })).toBeVisible();
});

test("conta-link: geração de módulo offline aponta para a conta", async ({ page }) => {
  await page.route("**/api/health", (route) => route.fulfill({
    json: {
      ok: true,
      features: { aiConfigured: true, supabaseConfigured: true, allowlistConfigured: false },
    },
  }));
  await page.route("https://example.invalid/**", (route) => route.abort());

  await page.goto("/trilhas");
  await page.getByRole("button", { name: /gerar módulo/i }).click();
  const dialog = page.getByRole("dialog", { name: /gerar módulo com ia/i });
  await expect(dialog.getByRole("link", { name: /entrar na conta/i })).toHaveAttribute("href", "/progresso#conta");
});

test("conta-link-no-ai: Scanner sem IA oferece Entrar na conta e leva ao cartão da conta", async ({ page }) => {
  await page.route("**/api/health", (route) => route.fulfill({
    json: {
      ok: true,
      features: { aiConfigured: false, supabaseConfigured: true, allowlistConfigured: false },
    },
  }));
  await page.route("https://example.invalid/**", (route) => route.abort());

  await page.goto("/scanner");
  await expect(page.getByText(/ia não configurada neste ambiente/i)).toBeVisible();
  const link = page.getByRole("link", { name: /entrar na conta/i });
  await expect(link).toHaveAttribute("href", "/progresso#conta");
  await link.click();
  await expect(page).toHaveURL(/\/progresso#conta$/);
  await expect(page.locator("#conta")).toBeVisible();
});

test("conta-link-no-ai: geração de módulo sem IA aponta para a conta", async ({ page }) => {
  await page.route("**/api/health", (route) => route.fulfill({
    json: {
      ok: true,
      features: { aiConfigured: false, supabaseConfigured: true, allowlistConfigured: false },
    },
  }));
  await page.route("https://example.invalid/**", (route) => route.abort());

  await page.goto("/trilhas");
  await page.getByRole("button", { name: /gerar módulo/i }).click();
  const dialog = page.getByRole("dialog", { name: /gerar módulo com ia/i });
  await expect(dialog.getByText(/configure o openrouter no servidor/i)).toBeVisible();
  const link = dialog.getByRole("link", { name: /entrar na conta/i });
  await expect(link).toHaveAttribute("href", "/progresso#conta");
  await link.click();
  await expect(page).toHaveURL(/\/progresso#conta$/);
  await expect(page.locator("#conta")).toBeVisible();
});

test("conta-link-sem-supabase: sem Supabase, nenhum aviso oferece Entrar na conta", async ({ page }) => {
  await page.route("**/api/health", (route) => route.fulfill({
    json: {
      ok: true,
      features: { aiConfigured: false, supabaseConfigured: false, allowlistConfigured: false },
    },
  }));

  await page.goto("/scanner");
  await expect(page.getByText(/ia não configurada neste ambiente/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /entrar na conta/i })).toHaveCount(0);

  await page.goto("/trilhas");
  await page.getByRole("button", { name: /gerar módulo/i }).click();
  const dialog = page.getByRole("dialog", { name: /gerar módulo com ia/i });
  await expect(dialog.getByText(/configure o openrouter no servidor/i)).toBeVisible();
  await expect(dialog.getByRole("link", { name: /entrar na conta/i })).toHaveCount(0);
});
