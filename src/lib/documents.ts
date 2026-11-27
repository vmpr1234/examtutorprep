import type { DocType } from "./types";

export const MAX_FILE_BYTES = 30 * 1024 * 1024;

const EXTENSION_TYPES: Record<string, DocType> = {
  ".pdf": "pdf",
  ".docx": "docx",
  ".txt": "txt",
  ".md": "md",
  ".png": "image",
  ".jpg": "image",
  ".jpeg": "image",
};

export const SUPPORTED_EXTENSIONS = Object.keys(EXTENSION_TYPES);

export function docTypeForName(name: string): DocType | undefined {
  const dot = name.lastIndexOf(".");
  if (dot < 0) return undefined;
  return EXTENSION_TYPES[name.slice(dot).toLowerCase()];
}

export const pagesLabel = (n: number) => `${n} ${n === 1 ? "page" : "pages"}`;
