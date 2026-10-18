import { nativeImage } from "electron";

// Claude downsamples images beyond ~1568px on the long edge anyway, and the
// API caps base64 images at 5 MB. Phone photos of handwritten working are
// often bigger, so shrink them here.
const MAX_EDGE = 1568;
const MAX_BYTES = 3.5 * 1024 * 1024;

export interface ImageData {
  mediaType: "image/png" | "image/jpeg";
  base64: string;
}

export function normaliseImage(image: ImageData): ImageData {
  const buffer = Buffer.from(image.base64, "base64");
  const img = nativeImage.createFromBuffer(buffer);
  if (img.isEmpty()) return image;

  const { width, height } = img.getSize();
  const longEdge = Math.max(width, height);
  if (longEdge <= MAX_EDGE && buffer.length <= MAX_BYTES) return image;

  const scale = Math.min(1, MAX_EDGE / longEdge);
  const resized = img.resize({
    width: Math.round(width * scale),
    height: Math.round(height * scale),
    quality: "best",
  });
  return { mediaType: "image/jpeg", base64: resized.toJPEG(85).toString("base64") };
}
