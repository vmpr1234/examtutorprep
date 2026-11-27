import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { UploadedDoc } from "../../src/lib/types";
import type { ParsedDoc } from "./parse";

/** Ids are UUIDs made by the app. Anything else never touches the disk, so an id can't point outside the folder. */
const SAFE_ID = /^[A-Za-z0-9-]{1,100}$/;

interface SavedDoc extends ParsedDoc {
  savedAt: number;
}

/**
 * Parsed documents, kept in memory for the model calls and saved to a folder so they're still there next time.
 * Insertion order is upload order, also after a restart (files are sorted by when they were saved).
 */
export function createDocumentStore(getDir: () => string) {
  const docs = new Map<string, ParsedDoc>();
  let loaded = false;

  const fileFor = (id: string) => join(getDir(), `${id}.json`);

  /** Reads every saved document once. A damaged file is skipped, not fatal. */
  function load(): void {
    if (loaded) return;
    loaded = true;
    let names: string[];
    try {
      names = readdirSync(getDir()).filter((n) => n.endsWith(".json"));
    } catch {
      return; // nothing saved yet
    }
    const saved: SavedDoc[] = [];
    for (const name of names) {
      try {
        const doc = JSON.parse(readFileSync(join(getDir(), name), "utf8")) as SavedDoc;
        if (SAFE_ID.test(doc.meta?.id) && doc.content?.kind) saved.push(doc);
      } catch {
        // skip it
      }
    }
    for (const doc of saved.sort((a, b) => (a.savedAt ?? 0) - (b.savedAt ?? 0))) {
      docs.set(doc.meta.id, { meta: doc.meta, content: doc.content });
    }
  }

  return {
    add(doc: ParsedDoc): void {
      load();
      docs.set(doc.meta.id, doc);
      if (!SAFE_ID.test(doc.meta.id)) return;
      try {
        mkdirSync(getDir(), { recursive: true });
        // Write to a temporary file first, so a crash mid-write can't leave a half-written document.
        const tmp = `${fileFor(doc.meta.id)}.tmp`;
        writeFileSync(tmp, JSON.stringify({ ...doc, savedAt: Date.now() }));
        renameSync(tmp, fileFor(doc.meta.id));
      } catch {
        // Still usable this session; it just won't be there next time.
      }
    },
    remove(id: string): void {
      load();
      docs.delete(id);
      if (SAFE_ID.test(id)) rmSync(fileFor(id), { force: true });
    },
    /** Returns the requested documents in upload order, skipping unknown ids. */
    get(ids: string[]): ParsedDoc[] {
      load();
      const wanted = new Set(ids);
      return [...docs.values()].filter((d) => wanted.has(d.meta.id));
    },
    /** Everything that's saved, in upload order. */
    list(): UploadedDoc[] {
      load();
      return [...docs.values()].map((d) => d.meta);
    },
    clearAll(): void {
      load();
      docs.clear();
      if (existsSync(getDir())) rmSync(getDir(), { recursive: true, force: true });
    },
  };
}
