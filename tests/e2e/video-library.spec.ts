import { test, expect } from "@playwright/test";

test("filtra as videoaulas e só carrega o player ao abrir a aula", async ({ page }) => {
  await page.route("https://www.youtube-nocookie.com/**", route => route.fulfill({ body: "" }));
  await page.goto("/trilhas");
  await page.getByRole("button", { name: "Videoaulas (47)" }).click();
  const filter = page.getByLabel("Filtrar videoaulas por matéria");
  await filter.selectOption("informatica");
  const list = filter.locator("..").getByRole("listitem");
  await expect(list).toHaveCount(8);
  await expect(page.locator("iframe")).toHaveCount(0);
  await list.first().getByRole("button").click();
  const dialog = page.getByRole("dialog", { name: "Videoaula" });
  await expect(dialog.locator("iframe")).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\//);
  await expect(dialog.getByRole("link")).toHaveAttribute("href", /^https:\/\/www\.youtube\.com\/watch/);
  await page.keyboard.press("Escape");
  await expect(page.locator("iframe")).toHaveCount(0);
});
