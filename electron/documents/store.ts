import type { ParsedDoc } from "./parse";

// Parsed documents live in memory for the session only (no persistence in
// prototype 1). Insertion order is upload order.
const docs = new Map<string, ParsedDoc>();

export const documentStore = {
  add(doc: ParsedDoc): void {
    docs.set(doc.meta.id, doc);
  },
  remove(id: string): void {
    docs.delete(id);
  },
  /** Returns the requested documents in upload order, skipping unknown ids. */
  get(ids: string[]): ParsedDoc[] {
    const wanted = new Set(ids);
    return [...docs.values()].filter((d) => wanted.has(d.meta.id));
  },
};
