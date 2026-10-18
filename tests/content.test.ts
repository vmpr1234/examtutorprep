import { describe, expect, it } from "vitest";
import { buildMessages, documentBlocks } from "../electron/ai/content";
import { DocumentsTooLargeError } from "../electron/ai/errors";
import type { ParsedDoc } from "../electron/documents/parse";

const textDoc: ParsedDoc = {
  meta: { id: "a", name: "notes.md", type: "md" },
  content: { kind: "text", text: "Chapter 3: Kinematics" },
};
const pdfDoc: ParsedDoc = {
  meta: { id: "b", name: "paper.pdf", type: "pdf", pages: 2 },
  content: { kind: "pdf", base64: "JVBERi0=" },
};
const imageDoc: ParsedDoc = {
  meta: { id: "c", name: "working.png", type: "image" },
  content: { kind: "image", mediaType: "image/png", base64: "iVBORw==" },
};

describe("documentBlocks", () => {
  it("puts a single cache breakpoint on the last block", () => {
    const blocks = documentBlocks([textDoc, pdfDoc, imageDoc]);
    expect(blocks.map((b) => b.type)).toEqual(["document", "document", "text", "image"]);
    expect(blocks.filter((b) => "cache_control" in b && b.cache_control)).toHaveLength(1);
    expect(blocks.at(-1)).toHaveProperty("cache_control", { type: "ephemeral" });
  });

  it("titles documents and labels images", () => {
    const [text, pdf, label] = documentBlocks([textDoc, pdfDoc, imageDoc]);
    expect(text).toMatchObject({ title: "notes.md", source: { type: "text", data: "Chapter 3: Kinematics" } });
    expect(pdf).toMatchObject({ title: "paper.pdf", source: { media_type: "application/pdf" } });
    expect(label).toEqual({ type: "text", text: "Document: working.png" });
  });
});

describe("buildMessages", () => {
  it("attaches documents ahead of the first user turn only", () => {
    const messages = buildMessages(
      [
        { role: "user", content: "Quiz me" },
        { role: "assistant", content: "Question 1…" },
        { role: "user", content: "42" },
      ],
      [textDoc],
    );
    expect(messages).toHaveLength(3);
    const first = messages[0].content;
    expect(Array.isArray(first)).toBe(true);
    if (Array.isArray(first)) {
      expect(first[0]).toMatchObject({ type: "document" });
      expect(first.at(-1)).toEqual({ type: "text", text: "Quiz me" });
    }
    expect(messages[1]).toEqual({ role: "assistant", content: "Question 1…" });
    expect(messages[2]).toEqual({ role: "user", content: "42" });
  });

  it("sends plain turns when there are no documents", () => {
    expect(buildMessages([{ role: "user", content: "Hi" }], [])).toEqual([{ role: "user", content: "Hi" }]);
  });

  it("refuses documents that can't fit in one request", () => {
    const huge: ParsedDoc = {
      meta: { id: "h", name: "huge.pdf", type: "pdf" },
      content: { kind: "pdf", base64: "A".repeat(31 * 1024 * 1024) },
    };
    expect(() => buildMessages([{ role: "user", content: "Hi" }], [huge])).toThrow(DocumentsTooLargeError);
  });
});
