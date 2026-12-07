export interface CompressedImage {
  dataUrl: string;
  base64: string;
  mimeType: "image/jpeg";
  sizeKb: number;
}

export async function compressImageFile(
  file: File,
  maxWidth = 1024,
  initialQuality = 0.72
): Promise<CompressedImage> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas context unavailable");
  }

  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  // Step down quality if needed to stay safely under 150 KB for Firestore storage
  let quality = initialQuality;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);

  while (dataUrl.length * 0.75 > 150 * 1024 && quality > 0.35) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }

  const base64 = dataUrl.split(",")[1] ?? "";
  return {
    dataUrl,
    base64,
    mimeType: "image/jpeg",
    sizeKb: Math.round((base64.length * 0.75) / 1024)
  };
}
