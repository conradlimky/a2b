/** Shrink a photo in the browser before upload: longest edge 1600 px, JPEG. */
import { fitWithin, MAX_PHOTO_BYTES } from "@/domain/journal";
import { MAX_OWN_IMAGE } from "@/domain/product-link";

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

/** a small copy to keep inside a list item: longest edge 480 px, as a data: address */
export async function smallPhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const { width, height } = fitWithin(bmp.width, bmp.height, 480);
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no-canvas");
  // a see-through picture on JPEG would turn black
  g.fillStyle = "white";
  g.fillRect(0, 0, width, height);
  g.drawImage(bmp, 0, 0, width, height);
  bmp.close();
  for (const q of [0.8, 0.6, 0.4]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (url.length <= MAX_OWN_IMAGE) return url;
  }
  throw new Error("too-large");
}
