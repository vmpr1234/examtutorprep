import { randomUUID } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { basename } from "node:path";
import type { AnswerAttachment } from "../src/lib/ipc";
import { MAX_FILE_BYTES } from "../src/lib/documents";
import { DocumentError, imageMediaType } from "./documents/parse";
import { normaliseImage, type ImageData } from "./images";

// Images attached to answers (photos of handwritten working), kept in memory
// until the renderer releases them at the end of a marking session.
const images = new Map<string, ImageData>();

export async function addAnswerImage(path: string): Promise<AnswerAttachment> {
  const name = basename(path);
  if ((await stat(path)).size > MAX_FILE_BYTES) throw new DocumentError(`${name} is over 30 MB.`);
  const buffer = await readFile(path);
  const mediaType = imageMediaType(buffer);
  if (!mediaType) throw new DocumentError(`${name} isn't a PNG or JPG image.`);

  const image = normaliseImage({ mediaType, base64: buffer.toString("base64") });
  const id = randomUUID();
  images.set(id, image);
  return { id, name, previewUrl: `data:${image.mediaType};base64,${image.base64}` };
}

export function getAnswerImages(ids: string[]): ImageData[] {
  return ids.flatMap((id) => images.get(id) ?? []);
}

export function releaseAnswerImages(ids: string[]): void {
  for (const id of ids) images.delete(id);
}
