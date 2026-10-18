import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DocumentError, parseDocument } from "../electron/documents/parse";

let dir: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "exam-prep-test-"));
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function fixture(name: string, data: string | Uint8Array): Promise<string> {
  const path = join(dir, name);
  await writeFile(path, data);
  return path;
}

async function minimalDocx(text: string): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`,
  );
  return zip.generateAsync({ type: "uint8array" });
}

describe("parseDocument", () => {
  it("reads text and markdown files", async () => {
    const txt = await parseDocument(await fixture("notes.txt", "Photosynthesis basics"));
    expect(txt.meta).toMatchObject({ name: "notes.txt", type: "txt" });
    expect(txt.content).toEqual({ kind: "text", text: "Photosynthesis basics" });

    const md = await parseDocument(await fixture("ch3.MD", "# Chapter 3"));
    expect(md.meta.type).toBe("md");
  });

  it("counts PDF pages and keeps the PDF as base64", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    pdf.addPage();
    pdf.addPage();
    const bytes = await pdf.save();

    const doc = await parseDocument(await fixture("paper.pdf", bytes));
    expect(doc.meta).toMatchObject({ type: "pdf", pages: 3 });
    expect(doc.content.kind).toBe("pdf");
    if (doc.content.kind === "pdf") {
      expect(Buffer.from(doc.content.base64, "base64").equals(Buffer.from(bytes))).toBe(true);
    }
  });

  it("extracts text from DOCX", async () => {
    const doc = await parseDocument(await fixture("guide.docx", await minimalDocx("Mark scheme Q1")));
    expect(doc.meta.type).toBe("docx");
    expect(doc.content).toMatchObject({ kind: "text" });
    if (doc.content.kind === "text") expect(doc.content.text).toContain("Mark scheme Q1");
  });

  it("detects image type from the file signature", async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    // A PNG saved with a .jpg extension is still sent as PNG.
    const doc = await parseDocument(await fixture("photo.jpg", png));
    expect(doc.meta.type).toBe("image");
    expect(doc.content).toMatchObject({ kind: "image", mediaType: "image/png" });

    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
    const jpegDoc = await parseDocument(await fixture("scan.jpeg", jpeg));
    expect(jpegDoc.content).toMatchObject({ kind: "image", mediaType: "image/jpeg" });
  });

  it("rejects unsupported, empty, oversized and corrupt files", async () => {
    await expect(parseDocument(await fixture("data.xlsx", "x"))).rejects.toThrow(DocumentError);
    await expect(parseDocument(await fixture("empty.txt", ""))).rejects.toThrow(/empty/);
    await expect(parseDocument(await fixture("blank.md", "  \n\t"))).rejects.toThrow(/No text/);
    await expect(parseDocument(await fixture("bad.pdf", "not a pdf"))).rejects.toThrow(/PDF/);
    await expect(parseDocument(await fixture("bad.png", "not an image"))).rejects.toThrow(DocumentError);

    const big = await fixture("huge.txt", Buffer.alloc(30 * 1024 * 1024 + 1, "a"));
    await expect(parseDocument(big)).rejects.toThrow(/30 MB/);
  });
});
