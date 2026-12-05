"use client";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * Redimensiona uma imagem no navegador e devolve um WebP leve.
 * - square: recorta no centro em formato quadrado (avatar).
 */
export async function resizeImage(file: File, max = 1280, square = false, quality = .86): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Escolha uma imagem.");
  if (file.size > 25 * 1024 * 1024) throw new Error("Imagem muito grande (máx. 25 MB).");
  const bmp = await loadBitmap(file);
  const sw = bmp.width, sh = bmp.height;
  let sx = 0, sy = 0, cw = sw, ch = sh;
  if (square) { const s = Math.min(sw, sh); sx = (sw - s) / 2; sy = (sh - s) / 2; cw = s; ch = s; }
  const scale = Math.min(1, max / Math.max(cw, ch));
  const w = Math.round(cw * scale), h = Math.round(ch * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp as CanvasImageSource, sx, sy, cw, ch, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", quality));
  if (blob && blob.type === "image/webp") return blob;
  // Safari antigo não gera WebP: cai para JPEG
  const jpg = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
  if (!jpg) throw new Error("Não foi possível processar a imagem.");
  return jpg;
}

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if ("createImageBitmap" in window) {
    try { return await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions); } catch { /* fallback */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally { URL.revokeObjectURL(url); }
}

/** Envia para o bucket privado `media` na pasta da própria integrante. Retorna o caminho salvo. */
export async function uploadImage(memberId: string, blob: Blob, prefix = ""): Promise<string> {
  const ext = blob.type === "image/jpeg" ? "jpg" : "webp";
  const path = `${memberId}/${prefix}${crypto.randomUUID()}.${ext}`;
  const { error } = await supabaseBrowser().storage.from("media").upload(path, blob, { contentType: blob.type, upsert: false });
  if (error) throw error;
  return path;
}
