import type { ImageSize } from "./types";

export async function readImageSize(source: Blob): Promise<ImageSize> {
  const bitmap = await createImageBitmap(source);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}
