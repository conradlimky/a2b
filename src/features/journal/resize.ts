/** Shrink a photo in the browser before upload: longest edge 1600 px, JPEG. */
import { fitWithin, MAX_PHOTO_BYTES } from "@/domain/journal";

export async function resizePhoto(file: File): Promise<{ image: Blob; size: { width: number; height: number } }> {
  if (!/^image\//.test(file.type)) throw new Error("not-image");
  const bmp = await createImageBitmap(file);
  const size = fitWithin(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no-canvas");
  g.drawImage(bmp, 0, 0, size.width, size.height);
  bmp.close();
  for (const q of [0.85, 0.7, 0.5]) {
    const image = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", q));
    if (image && image.size <= MAX_PHOTO_BYTES) return { image, size };
  }
  throw new Error("too-large");
}
