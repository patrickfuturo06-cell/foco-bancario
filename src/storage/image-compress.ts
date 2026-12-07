export const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MAX_IMAGE_DIMENSION = 1400;
export const MAX_IMAGE_BYTES = 1_500_000;

export interface CompressedImageResult {
  blob: Blob;
  mimeType: "image/jpeg" | "image/webp";
  width: number;
  height: number;
  previewDataUrl: string;
}

export function validateImageFileBeforeCompress(file: File): void {
  const mime = file.type.toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mime as AllowedImageMime)) {
    throw new Error("Formato de imagem inválido. Envie JPG, PNG ou WebP.");
  }
  if (file.size === 0) {
    throw new Error("O arquivo de imagem está vazio.");
  }
}

export function computeTargetDimensions(
  width: number,
  height: number,
  maxDimension: number = MAX_IMAGE_DIMENSION
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    throw new Error("Dimensões de imagem inválidas.");
  }
  const largest = Math.max(width, height);
  if (largest <= maxDimension) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const ratio = maxDimension / largest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Não foi possível ler a imagem selecionada."));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: "image/jpeg" | "image/webp", quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Falha ao comprimir a imagem."));
          return;
        }
        resolve(blob);
      },
      mime,
      quality
    );
  });
}

export async function compressQuestionImage(
  file: File,
  opts?: { maxDimension?: number; maxBytes?: number }
): Promise<CompressedImageResult> {
  validateImageFileBeforeCompress(file);
  const maxDimension = opts?.maxDimension ?? MAX_IMAGE_DIMENSION;
  const maxBytes = opts?.maxBytes ?? MAX_IMAGE_BYTES;

  const img = await loadImageElement(file);
  const target = computeTargetDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height, maxDimension);

  const canvas = document.createElement("canvas");
  canvas.width = target.width;
  canvas.height = target.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Contexto Canvas indisponível neste navegador.");
  }
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, target.width, target.height);
  ctx.drawImage(img, 0, 0, target.width, target.height);

  const outputMime: "image/jpeg" | "image/webp" = "image/jpeg";
  const qualities = [0.82, 0.72, 0.6, 0.48];
  let finalBlob: Blob | null = null;

  for (const quality of qualities) {
    const candidate = await canvasToBlob(canvas, outputMime, quality);
    finalBlob = candidate;
    if (candidate.size <= maxBytes) break;
  }

  if (!finalBlob || finalBlob.size > maxBytes) {
    throw new Error("A imagem ficou acima de 1,5 MB mesmo após compressão. Tente recortar só o enunciado.");
  }

  // Generate lightweight preview thumbnail for local history only
  const thumbDims = computeTargetDimensions(target.width, target.height, 360);
  const thumbCanvas = document.createElement("canvas");
  thumbCanvas.width = thumbDims.width;
  thumbCanvas.height = thumbDims.height;
  const thumbCtx = thumbCanvas.getContext("2d");
  let previewDataUrl = "";
  if (thumbCtx) {
    thumbCtx.drawImage(canvas, 0, 0, thumbDims.width, thumbDims.height);
    previewDataUrl = thumbCanvas.toDataURL("image/jpeg", 0.65);
  }

  return {
    blob: finalBlob,
    mimeType: outputMime,
    width: target.width,
    height: target.height,
    previewDataUrl,
  };
}
