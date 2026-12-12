import { expect, test, type Page } from "@playwright/test";

async function readAttemptsFromIndexedDb(page: Page, sessionId: string) {
  return page.evaluate(async (targetSessionId) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("foco-bancario::guest", 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const attempts = await new Promise<Array<{
      id: string;
      sessionId: string;
      moduleId: string;
      questionId: string;
      selectedOption: number;
      isCorrect: boolean;
      answeredAt: string;
    }>>((resolve, reject) => {
      const tx = db.transaction("kv", "readonly");
      const req = tx.objectStore("kv").get("question_attempts");
      req.onsuccess = () => resolve((req.result as never[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return attempts.filter((a) => a.sessionId === targetSessionId);
  }, sessionId);
}

async function advancePastTheory(page: Page) {
  for (let i = 0; i < 6; i++) {
    const goQuestions = page.getByRole("button", { name: /ir para questões/i });
    if (await goQuestions.isVisible()) {
      await goQuestions.click();
      return;
    }
    await page.getByRole("button", { name: /próximo cartão/i }).click();
  }
}

test.describe("Retomada de questões após reload no Modo Foco", () => {
  test("rota padrão (/bloco?id=...): mantém alternativa, feedback, avançar, evita tentativa duplicada e preserva resumo", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");
    await page.getByRole("button", { name: /bloco rápido/i }).click();
    await expect(page).toHaveURL(/\/bloco\?id=.+/);

    const sessionId = new URL(page.url()).searchParams.get("id");
    expect(sessionId).toBeTruthy();

    await advancePastTheory(page);
    await expect(page.getByText(/questão estilo cesgranrio/i)).toBeVisible();
    await expect(page.getByText("1 / 3")).toBeVisible();

    // Responde questão 1 e avança para questão 2
    const optionButtons = page.locator("main button").filter({ hasText: /^[A-E]/ });
    await optionButtons.nth(0).click();
    await page.getByRole("button", { name: /confirmar resposta/i }).click();
    await page.getByRole("button", { name: /próxima questão/i }).click();

    await expect(page.getByText("2 / 3")).toBeVisible();

    // Responde questão 2 pela letra C exibida e recarrega antes de avançar.
    const displayedOptions = await page.getByRole("group", { name: "Alternativas" }).getByRole("button").allTextContents();
    await optionButtons.nth(2).click();
    await page.getByRole("button", { name: /confirmar resposta/i }).click();

    const feedbackLocator = page.getByText(/acertou!|gabarito: letra [a-e]/i);
    await expect(feedbackLocator).toBeVisible();
    const expectedFeedback = (await feedbackLocator.textContent())?.trim();
    const nextButton = page.getByRole("button", { name: /próxima questão/i });
    await expect(nextButton).toBeVisible();

    // Recarrega a página padrão antes de avançar
    await page.reload();

    await expect(page.getByText("2 / 3")).toBeVisible();
    await expect(page.getByRole("button", { name: /confirmar resposta/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /próxima questão/i })).toBeEnabled();
    await expect(feedbackLocator).toHaveText(expectedFeedback ?? "");

    const reloadedOptions = page.locator("main button").filter({ hasText: /^[A-E]/ });
    await expect(reloadedOptions.nth(2)).toBeDisabled();
    await expect(reloadedOptions.nth(2)).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("group", { name: "Alternativas" }).getByRole("button")).toHaveText(displayedOptions);

    const attemptsAfterReload = await readAttemptsFromIndexedDb(page, sessionId!);
    expect(attemptsAfterReload).toHaveLength(2);

    // Avança para a questão 3, responde e conclui o bloco
    await page.getByRole("button", { name: /próxima questão/i }).click();
    await expect(page.getByText("3 / 3")).toBeVisible();
    await reloadedOptions.nth(1).click();
    await page.getByRole("button", { name: /confirmar resposta/i }).click();
    await page.getByRole("button", { name: /ir para revisão/i }).click();

    for (let i = 0; i < 3; i++) {
      await page.getByRole("button", { name: /mostrar resposta/i }).click();
      await page.getByRole("button", { name: /dominei/i }).click();
    }

    await expect(page.getByRole("heading", { name: /bloco concluído/i })).toBeVisible();

    const finalAttempts = await readAttemptsFromIndexedDb(page, sessionId!);
    expect(finalAttempts).toHaveLength(3);
    const expectedAccuracy = Math.round(
      (finalAttempts.filter((a) => a.isCorrect).length / finalAttempts.length) * 100
    );
    await expect(page.getByText(`${expectedAccuracy}%`, { exact: true })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test("rota antiga (/bloco/[sessionId]): mantém alternativa, feedback, avançar, evita tentativa duplicada e preserva resumo", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");
    await page.getByRole("button", { name: /bloco rápido/i }).click();
    await expect(page).toHaveURL(/\/bloco\?id=.+/);

    const sessionId = new URL(page.url()).searchParams.get("id");
    expect(sessionId).toBeTruthy();

    // Abre a rota antiga /bloco/[sessionId]
    await page.goto(`/bloco/${sessionId}`);
    await advancePastTheory(page);
    await expect(page.getByText("1 / 3")).toBeVisible();

    const optionButtons = page.locator("main button").filter({ hasText: /^[A-E]/ });
    await optionButtons.nth(3).click();
    await page.getByRole("button", { name: /confirmar resposta/i }).click();

    const feedbackLocator = page.getByText(/acertou!|gabarito: letra [a-e]/i);
    await expect(feedbackLocator).toBeVisible();
    const expectedFeedback = (await feedbackLocator.textContent())?.trim();

    // Recarrega na rota antiga antes de avançar
    await page.reload();

    await expect(page).toHaveURL(new RegExp(`/bloco/${sessionId}$`));
    await expect(page.getByText("1 / 3")).toBeVisible();
    await expect(page.getByRole("button", { name: /confirmar resposta/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /próxima questão/i })).toBeEnabled();
    await expect(feedbackLocator).toHaveText(expectedFeedback ?? "");

    const reloadedOptions = page.locator("main button").filter({ hasText: /^[A-E]/ });
    await expect(reloadedOptions.nth(3)).toBeDisabled();
    await expect(reloadedOptions.nth(3)).toHaveAttribute("aria-pressed", "true");

    expect(await readAttemptsFromIndexedDb(page, sessionId!)).toHaveLength(1);

    await page.getByRole("button", { name: /próxima questão/i }).click();
    for (let i = 0; i < 2; i++) {
      await reloadedOptions.nth(0).click();
      await page.getByRole("button", { name: /confirmar resposta/i }).click();
      await page.getByRole("button", { name: /próxima questão|ir para revisão/i }).click();
    }

    for (let i = 0; i < 3; i++) {
      await page.getByRole("button", { name: /mostrar resposta/i }).click();
      await page.getByRole("button", { name: /dominei/i }).click();
    }

    await expect(page.getByRole("heading", { name: /bloco concluído/i })).toBeVisible();

    const finalAttempts = await readAttemptsFromIndexedDb(page, sessionId!);
    expect(finalAttempts).toHaveLength(3);
    const expectedAccuracy = Math.round(
      (finalAttempts.filter((a) => a.isCorrect).length / finalAttempts.length) * 100
    );
    await expect(page.getByText(`${expectedAccuracy}%`, { exact: true })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test("preserva tentativas existentes (incluindo duplicata legada) e conta cada questão do bloco uma vez no resumo", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");
    await page.getByRole("button", { name: /bloco rápido/i }).click();
    await expect(page).toHaveURL(/\/bloco\?id=.+/);

    const sessionId = new URL(page.url()).searchParams.get("id");
    expect(sessionId).toBeTruthy();

    await advancePastTheory(page);
    await expect(page.getByText("1 / 3")).toBeVisible();

    // A alternativa do Bacen continua com índice original 1 em qualquer posição visual.
    await page.getByRole("button", { name: /Banco Central do Brasil/ }).click();
    await page.getByRole("button", { name: /confirmar resposta/i }).click();
    await expect(page.getByText("Acertou!")).toBeVisible();
    await page.getByRole("button", { name: /próxima questão/i }).click();
    await expect(page.getByText("2 / 3")).toBeVisible();

    // Injeta uma duplicata legada para Q1 (também correta) no IndexedDB para simular base pré-existente
    const injectedCount = await page.evaluate(async (targetSessionId) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open("foco-bancario::guest", 1);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const existing = await new Promise<Array<{
        id: string;
        sessionId: string;
        moduleId: string;
        questionId: string;
        selectedOption: number;
        isCorrect: boolean;
        answeredAt: string;
      }>>((resolve, reject) => {
        const tx = db.transaction("kv", "readonly");
        const req = tx.objectStore("kv").get("question_attempts");
        req.onsuccess = () => resolve((req.result as never[]) ?? []);
        req.onerror = () => reject(req.error);
      });
      const q1First = existing.find((a) => a.sessionId === targetSessionId);
      if (!q1First) {
        db.close();
        return 0;
      }
      const next = [
        ...existing,
        {
          ...q1First,
          id: "legacy-dup-q1",
          answeredAt: new Date(Date.parse(q1First.answeredAt) + 5000).toISOString(),
        },
      ];
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("kv", "readwrite");
        tx.objectStore("kv").put(next, "question_attempts");
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return next.filter((a) => a.sessionId === targetSessionId).length;
    }, sessionId!);
    expect(injectedCount).toBe(2);

    // Escolhe distratores pelo texto, independentemente da letra sorteada.
    await page.reload();
    await expect(page.getByText("2 / 3")).toBeVisible();
    for (const option of [/Presidente da República/, /Carteira de crédito imobiliário/]) {
      await page.getByRole("button", { name: option }).click();
      await page.getByRole("button", { name: /confirmar resposta/i }).click();
      await expect(page.getByText(/gabarito: letra/i)).toBeVisible();
      await page.getByRole("button", { name: /próxima questão|ir para revisão/i }).click();
    }

    for (let i = 0; i < 3; i++) {
      await page.getByRole("button", { name: /mostrar resposta/i }).click();
      await page.getByRole("button", { name: /dominei/i }).click();
    }

    await expect(page.getByRole("heading", { name: /bloco concluído/i })).toBeVisible();

    // As tentativas existentes são preservadas (Q1 x2 legadas + Q2 + Q3 = 4 registros),
    // mas o resumo conta cada uma das 3 questões exatamente 1x: 1 acerto / 3 = 33%
    // (difere de 0% sem Q1 pré-reload e de 50% contando duplicata)
    const allAttempts = await readAttemptsFromIndexedDb(page, sessionId!);
    expect(allAttempts).toHaveLength(4);
    expect(allAttempts.find(a => a.questionId === "cb-m1-q1")?.selectedOption).toBe(1);
    expect(allAttempts.some((a) => a.id === "legacy-dup-q1")).toBe(true);
    await expect(page.getByText("33%", { exact: true })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test("P1 no navegador: falha transitória no IndexedDB preserva questão, exibe alerta acessível, não gera pageerror e permite retentar", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");
    await page.getByRole("button", { name: /bloco rápido/i }).click();
    await expect(page).toHaveURL(/\/bloco\?id=.+/);

    const sessionId = new URL(page.url()).searchParams.get("id");
    expect(sessionId).toBeTruthy();

    await advancePastTheory(page);
    await expect(page.getByText("1 / 3")).toBeVisible();

    // Simula falha transitória (QuotaExceededError) na primeira escrita em question_attempts
    await page.evaluate(() => {
      const origPut = IDBObjectStore.prototype.put;
      let failedOnce = false;
      IDBObjectStore.prototype.put = function (value: unknown, key?: IDBValidKey) {
        if (!failedOnce && key === "question_attempts") {
          failedOnce = true;
          throw new DOMException("Quota exceeded", "QuotaExceededError");
        }
        return origPut.call(this, value, key);
      };
    });

    const correctButton = page.getByRole("button", { name: /Banco Central do Brasil/ });
    await correctButton.click();
    await page.getByRole("button", { name: /confirmar resposta/i }).click();

    const errorAlert = page.locator("main").getByRole("alert");
    await expect(errorAlert).toBeVisible();
    await expect(errorAlert).toContainText(/não foi possível salvar sua resposta/i);
    await expect(page.getByText("1 / 3")).toBeVisible();
    await expect(correctButton).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: /próxima questão/i })).toHaveCount(0);
    expect(pageErrors).toEqual([]);

    // Retentativa deve gravar 1 tentativa e avançar normalmente
    await page.getByRole("button", { name: /confirmar resposta/i }).click();
    await expect(page.getByText("Acertou!")).toBeVisible();
    await expect(errorAlert).toHaveCount(0);
    await expect(page.getByRole("button", { name: /próxima questão/i })).toBeEnabled();
    expect(await readAttemptsFromIndexedDb(page, sessionId!)).toHaveLength(1);
    expect(pageErrors).toEqual([]);
  });
});
