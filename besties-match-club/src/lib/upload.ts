"use client";
import { supabaseBrowser } from "./supabase/client";

/** Redimensiona no aparelho (WebP) antes de enviar: carregamento rápido e menos dados. */
export async function resizeImage(file: File, max = 1280, square = false): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Escolha um arquivo de imagem.");
  if (file.size > 15 * 1024 * 1024) throw new Error("Imagem muito grande (máx. 15 MB).");
  const bmp = await createImageBitmap(file).catch(() => null);
  const img: CanvasImageSource & { width: number; height: number } = bmp ?? (await loadImg(file));
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (square) { const s = Math.min(sw, sh); sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s; }
  const scale = Math.min(1, max / Math.max(sw, sh));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale); canvas.height = Math.round(sh * scale);
  canvas.getContext("2d")!.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.85));
  if (blob) return blob;
  return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Falha ao processar a imagem."))), "image/jpeg", 0.86));
}

function loadImg(file: File) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Não consegui abrir essa imagem."));
    i.src = URL.createObjectURL(file);
  });
}

/** Envia para a pasta da própria integrante no bucket privado. Retorna o caminho salvo. */
export async function uploadImage(memberId: string, file: File, opts: { max?: number; square?: boolean; prefix?: string } = {}) {
  const blob = await resizeImage(file, opts.max ?? 1280, opts.square);
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const path = `${memberId}/${opts.prefix ?? "img"}-${crypto.randomUUID()}.${ext}`;
  const { error } = await supabaseBrowser().storage.from("media").upload(path, blob, { contentType: blob.type, upsert: false });
  if (error) throw error;
  return path;
}
