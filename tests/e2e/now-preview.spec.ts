import { expect, test, type Page } from "@playwright/test";

async function readGuestKv<T>(page: Page, key: string): Promise<T | null> {
  return await page.evaluate(async (targetKey) => {
    return await new Promise<T | null>((resolve) => {
      const req = indexedDB.open("foco-bancario::guest", 1);
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains("kv")) {
            resolve(null);
            return;
          }
          const tx = db.transaction("kv", "readonly");
          const getReq = tx.objectStore("kv").get(targetKey);
          getReq.onerror = () => resolve(null);
          getReq.onsuccess = () => resolve((getReq.result as T | undefined) ?? null);
        } catch {
          resolve(null);
        }
      };
    });
  }, key);
}

async function writeGuestKv(page: Page, key: string, value: unknown): Promise<void> {
  await page.evaluate(
    async ({ targetKey, payload }) => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("foco-bancario::guest", 1);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("kv", "readwrite");
          tx.objectStore("kv").put(payload, targetKey);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      });
    },
    { targetKey: key, payload: value }
  );
}

async function hasHorizontalOverflow(page: Page): Promise<boolean> {
  return await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
  );
}

test("tela Agora exibe meta configurada (90 min) e prévia real para 30 min sem estouro horizontal", async ({
  page,
}, testInfo) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/progresso");
  await expect(page.getByRole("heading", { name: /progresso e ajustes/i })).toBeVisible();

  await page.getByRole("button", { name: "Meta de 90 min", exact: true }).click();
  await expect
    .poll(async () => {
      const s = await readGuestKv<{ dailyGoalMinutes?: number }>(page, "user_settings");
      return s?.dailyGoalMinutes ?? null;
    })
    .toBe(90);

  await page.getByRole("button", { name: "30 min", exact: true }).click();
  await expect
    .poll(async () => {
      const s = await readGuestKv<{ dailyGoalMinutes?: number; blockDurationMinutes?: number }>(
        page,
        "user_settings"
      );
      return s ? { goal: s.dailyGoalMinutes, block: s.blockDurationMinutes } : null;
    })
    .toEqual({ goal: 90, block: 30 });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: /seu foco de hoje/i })).toBeVisible();
  await expect(page.getByText("/ 90 min hoje")).toBeVisible();
  await expect(page.getByText("Próximo bloco · 30 min")).toBeVisible();
  if (testInfo.project.name === "desktop-chrome") {
    for (const route of ["/", "/progresso", "/trilhas", "/revisao", "/scanner"]) {
      await page.goto(route);
      await expect(page.getByText("Cesgranrio · 1h30/dia")).toBeVisible();
    }
    await page.goto("/");
    await expect(page.getByText("Próximo bloco · 30 min")).toBeVisible();
  }

  // Bloco recomendado inicial de 30 min tem 3 cartões de teoria, 8 questões e 6 flashcards
  await expect(page.getByTestId("preview-theory-count")).toHaveText("3 cartões");
  await expect(page.getByTestId("preview-questions-count")).toHaveText("8 questões");
  await expect(page.getByTestId("preview-flashcards-count")).toHaveText("6 cards");

  expect(await hasHorizontalOverflow(page)).toBe(false);

  // Ao iniciar o bloco recomendado, o snapshot salvo e a etapa ativa devem bater 100% com a prévia
  await page.getByRole("button", { name: "Começar · 30 min" }).click();
  await expect(page.getByText(/Etapa 1\/3 · Teoria 1\/3/i)).toBeVisible({ timeout: 10000 });

  await expect
    .poll(async () => {
      const sessions = await readGuestKv<
        Array<{
          status?: string;
          itemSnapshot?: {
            theoryCardIds?: string[];
            questionIds?: string[];
            flashcardIds?: string[];
          };
        }>
      >(page, "study_sessions");
      const active = sessions?.find((s) => s && s.status === "in_progress") ?? sessions?.[0];
      if (!active?.itemSnapshot) return null;
      return {
        theory: active.itemSnapshot.theoryCardIds?.length ?? -1,
        questions: active.itemSnapshot.questionIds?.length ?? -1,
        flashcards: active.itemSnapshot.flashcardIds?.length ?? -1,
      };
    })
    .toEqual({ theory: 3, questions: 8, flashcards: 6 });

  expect(await hasHorizontalOverflow(page)).toBe(false);
  expect(consoleErrors).toEqual([]);
});

test("relógio controlado no mesmo dia preserva prévia no clique principal e no atalho 15 min após revisão vencer", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.clock.install({ time: new Date("2026-12-07T10:00:00.000Z") });
  await page.clock.setFixedTime(new Date("2026-12-07T10:00:00.000Z"));

  // Semear 7 revisões já vencidas + 1 vencendo às 10h01 no mesmo dia
  await page.goto("/");
  await expect(page.getByText("SFN, CMN, Banco Central e Bancos")).toBeVisible();

  const reviews = Array.from({ length: 8 }, (_, idx) => ({
    id: `flashcard:e2e-rev-${idx + 1}`,
    itemType: "flashcard",
    itemId: `e2e-rev-${idx + 1}`,
    subjectId: "conhecimentos-bancarios",
    moduleId: null,
    frontOverride: `Pergunta E2E ${idx + 1}`,
    backOverride: `Resposta E2E ${idx + 1}`,
    repetitions: 1,
    intervalDays: 1,
    easeFactor: 2.5,
    dueAt: idx === 7 ? "2026-12-07T10:01:00.000Z" : "2026-12-01T10:00:00.000Z",
    lastRating: "hard",
    updatedAt: "2026-12-01T10:00:00.000Z",
    deletedAt: null,
  }));
  await writeGuestKv(page, "review_items", reviews);

  await page.reload();
  await expect(page.getByText(/7 cartões vencidos para revisão/i)).toBeVisible();
  await expect(page.getByText("SFN, CMN, Banco Central e Bancos")).toBeVisible();
  await expect(page.getByTestId("preview-theory-count")).toHaveText("3 cartões");

  // Avança para 10:02 no mesmo dia: a 8ª revisão venceu após a prévia exibida
  await page.clock.setFixedTime(new Date("2026-12-07T10:02:00.000Z"));
  await page.getByRole("button", { name: "Começar · 20 min" }).click();
  await expect(page.getByText(/Etapa 1\/3 · Teoria 1\/3/i)).toBeVisible({ timeout: 10000 });

  await expect
    .poll(async () => {
      const sessions = await readGuestKv<
        Array<{
          sessionType?: string;
          subjectId?: string;
          moduleId?: string | null;
          startedAt?: string;
          itemSnapshot?: { theoryCardIds?: string[] };
        }>
      >(page, "study_sessions");
      const first = sessions?.[0];
      if (!first) return null;
      return {
        sessionType: first.sessionType,
        subjectId: first.subjectId,
        moduleId: first.moduleId,
        startedAt: first.startedAt,
        theory: first.itemSnapshot?.theoryCardIds?.length ?? -1,
      };
    })
    .toEqual({
      sessionType: "module",
      subjectId: "conhecimentos-bancarios",
      moduleId: "cb-mod-1",
      startedAt: "2026-12-07T10:02:00.000Z",
      theory: 3,
    });

  // Resetar estudo para validar o atalho de 15 min no mesmo cenário de relógio
  await page.clock.setFixedTime(new Date("2026-12-07T10:00:00.000Z"));
  await page.goto("/scanner");
  await writeGuestKv(page, "study_sessions", []);
  await page.goto("/");
  await expect(page.getByText(/7 cartões vencidos para revisão/i)).toBeVisible();
  await expect(page.getByText("SFN, CMN, Banco Central e Bancos")).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-12-07T10:02:00.000Z"));
  await page.getByRole("button", { name: /Bloco rápido \(15 min\)/i }).click();
  await expect(page.getByText(/Etapa 1\/3 · Teoria 1\/3/i)).toBeVisible({ timeout: 10000 });

  await expect
    .poll(async () => {
      const sessions = await readGuestKv<
        Array<{
          sessionType?: string;
          subjectId?: string;
          moduleId?: string | null;
          targetMinutes?: number;
          startedAt?: string;
          itemSnapshot?: { theoryCardIds?: string[] };
        }>
      >(page, "study_sessions");
      const first = sessions?.[0];
      if (!first) return null;
      return {
        sessionType: first.sessionType,
        subjectId: first.subjectId,
        moduleId: first.moduleId,
        targetMinutes: first.targetMinutes,
        startedAt: first.startedAt,
        theory: first.itemSnapshot?.theoryCardIds?.length ?? -1,
      };
    })
    .toEqual({
      sessionType: "module",
      subjectId: "conhecimentos-bancarios",
      moduleId: "cb-mod-1",
      targetMinutes: 15,
      startedAt: "2026-12-07T10:02:00.000Z",
      theory: 3,
    });

  expect(await hasHorizontalOverflow(page)).toBe(false);
  expect(consoleErrors).toEqual([]);
});

test("trilha personalizada vazia não empresta conteúdo nem abre bloco", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await page.route("**/api/health", (route) => route.fulfill({
    json: {
      ok: true,
      features: { aiConfigured: true, supabaseConfigured: false, allowlistConfigured: false },
    },
  }));

  await page.goto("/trilhas");
  await page.getByRole("button", { name: "Nova trilha", exact: true }).click();
  await page.getByLabel("Nome da trilha").fill("Trilha Fictícia Vazia");
  await page.getByLabel(/matérias \(separadas por vírgula/i).fill("Matéria Fictícia");
  await page.getByRole("button", { name: "Criar trilha", exact: true }).click();
  await expect(page.getByRole("button", { name: "Trilha Fictícia Vazia", exact: true })).toBeVisible();
  await expect
    .poll(async () => {
      const settings = await readGuestKv<{ activeTrackId: string }>(page, "user_settings");
      return settings?.activeTrackId;
    })
    .toMatch(/^track-/);

  await page.getByRole("link", { name: "Agora", exact: true }).filter({ visible: true }).click();
  await expect(page.locator('footer a[href="/trilhas"]')).toContainText("Trilha Fictícia Vazia");
  await expect(page.getByTestId("preview-theory-count")).toHaveText("0 cartões");
  await expect(page.getByTestId("preview-questions-count")).toHaveText("0 questões");
  await expect(page.getByTestId("preview-flashcards-count")).toHaveText("0 cards");
  await expect(page.getByRole("heading", { name: "Sem material de estudo" })).toBeVisible();
  await expect(page.getByText(/já completou o núcleo inicial/i)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Começar · 20 min" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Bloco rápido (15 min)" })).toBeDisabled();

  await page.getByRole("button", { name: "Trocar matéria" }).click();
  await page.getByRole("button", { name: "Matéria Fictícia", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: /matéria está sem material/i })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  expect((await readGuestKv<unknown[]>(page, "study_sessions")) ?? []).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);

  await page.getByRole("button", { name: "Abrir Trilhas" }).click();
  await expect(page).toHaveURL(/\/trilhas$/);
  await expect(page.getByRole("button", { name: "Trilha Fictícia Vazia", exact: true })).toBeVisible();
  expect(await hasHorizontalOverflow(page)).toBe(false);
  expect(errors).toEqual([]);
});
