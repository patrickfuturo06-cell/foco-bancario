import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

describe("PWA offline para rota /bloco (Important #3)", () => {
  it("pré-cacheia /bloco no APP_SHELL e usa pathname (sem query string) no fallback offline", () => {
    const sw = fs.readFileSync(path.resolve(process.cwd(), "public/sw.js"), "utf8");
    expect(sw).toContain('"/bloco"');
    expect(sw).toMatch(/caches\.match\(url\.pathname\)/);
  });

  it("define página estática src/app/bloco/page.tsx para abrir blocos offline via query ?id=", () => {
    const pagePath = path.resolve(process.cwd(), "src/app/bloco/page.tsx");
    expect(fs.existsSync(pagePath)).toBe(true);
  });
});
