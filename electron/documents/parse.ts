import { readFile, stat } from "node:fs/promises";
import { basename } from "node:path";
import { randomUUID } from "node:crypto";
import mammoth from "mammoth";
import { PDFDocument } from "pdf-lib";
import { MAX_FILE_BYTES, docTypeForName } from "../../src/lib/documents";
import type { UploadedDoc } from "../../src/lib/types";

/** What gets sent to the model for a document. */
export type DocContent =
  | { kind: "pdf"; base64: string }
  | { kind: "text"; text: string }
  | { kind: "image"; mediaType: "image/png" | "image/jpeg"; base64: string };

export interface ParsedDoc {
  meta: UploadedDoc;
  content: DocContent;
}

/** A user-facing reason a file couldn't be added. */
export class DocumentError extends Error {}

export async function parseDocument(path: string): Promise<ParsedDoc> {
  const name = basename(path);
  const type = docTypeForName(name);
  if (!type) {
    throw new DocumentError("This file type isn't supported. Use PDF, DOCX, TXT, MD, PNG or JPG.");
  }

  const { size } = await stat(path);
  if (size > MAX_FILE_BYTES) {
    const mb = (size / (1024 * 1024)).toFixed(1);
    throw new DocumentError(`This file is ${mb} MB. The limit is 30 MB per file.`);
  }
  if (size === 0) throw new DocumentError("This file is empty.");

  const buffer = await readFile(path);
  const meta: UploadedDoc = { id: randomUUID(), name, type };

  switch (type) {
    case "pdf": {
      meta.pages = await countPdfPages(buffer);
      return { meta, content: { kind: "pdf", base64: buffer.toString("base64") } };
    }
    case "docx": {
      let text: string;
      try {
        ({ value: text } = await mammoth.extractRawText({ buffer }));
      } catch {
        throw new DocumentError("This Word document couldn't be read. It may be corrupted.");
      }
      return { meta, content: { kind: "text", text: requireText(text) } };
    }
    case "txt":
    case "md":
      return { meta, content: { kind: "text", text: requireText(buffer.toString("utf8")) } };
    case "image": {
      const mediaType = imageMediaType(buffer);
      if (!mediaType) throw new DocumentError("This image couldn't be read as a PNG or JPG.");
      return { meta, content: { kind: "image", mediaType, base64: buffer.toString("base64") } };
    }
  }
}

async function countPdfPages(buffer: Buffer): Promise<number> {
  try {
    const pdf = await PDFDocument.load(buffer, { ignoreEncryption: true, updateMetadata: false });
    return pdf.getPageCount();
  } catch {
    throw new DocumentError("This PDF couldn't be read. It may be corrupted.");
  }
}

function requireText(text: string): string {
  if (!text.trim()) throw new DocumentError("No text was found in this document.");
  return text;
}

// Trust the file's signature over its extension; the API rejects mismatches.
export function imageMediaType(buffer: Buffer): "image/png" | "image/jpeg" | undefined {
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  return undefined;
}
