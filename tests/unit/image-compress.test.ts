import { describe, expect, it } from "vitest";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_DIMENSION,
  computeTargetDimensions,
  validateImageFileBeforeCompress,
} from "@/storage/image-compress";

describe("Compressão e validação de imagem do Scanner (Review Focus #4)", () => {
  it("rejeita MIME inválido como application/pdf ou text/plain", () => {
    const pdf = new File([new Uint8Array([1, 2, 3])], "prova.pdf", { type: "application/pdf" });
    expect(() => validateImageFileBeforeCompress(pdf)).toThrow(/formato|imagem/i);
    expect(ALLOWED_IMAGE_MIME_TYPES).toEqual(["image/jpeg", "image/png", "image/webp"]);
  });

  it("redimensiona proporcionalmente mantendo maior lado <= 1400px", () => {
    expect(MAX_IMAGE_DIMENSION).toBe(1400);
    expect(MAX_IMAGE_BYTES).toBe(1_500_000);

    expect(computeTargetDimensions(4000, 3000, 1400)).toEqual({ width: 1400, height: 1050 });
    expect(computeTargetDimensions(2100, 2800, 1400)).toEqual({ width: 1050, height: 1400 });
    expect(computeTargetDimensions(800, 600, 1400)).toEqual({ width: 800, height: 600 });
  });
});
