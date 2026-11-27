import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ParsedDoc } from "../electron/documents/parse";
import { createDocumentStore } from "../electron/documents/store";

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "doc-store-"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const doc = (id: string, name: string, text = `contents of ${name}`): ParsedDoc => ({
  meta: { id, name, type: "txt" },
  content: { kind: "text", text },
});

/** A second store on the same folder is what the app sees after a restart. */
const restart = () => createDocumentStore(() => dir);

describe("saved documents", () => {
  it("are still there after a restart, with their content, in upload order", async () => {
    const store = createDocumentStore(() => dir);
    store.add(doc("aaaa-1", "first.txt"));
    await new Promise((r) => setTimeout(r, 5)); // different save times
    store.add({ meta: { id: "bbbb-2", name: "photo.png", type: "image" }, content: { kind: "image", mediaType: "image/png", base64: "QUJD" } });

    const after = restart();
    expect(after.list().map((d) => d.name)).toEqual(["first.txt", "photo.png"]);
    expect(after.get(["aaaa-1"])[0].content).toEqual({ kind: "text", text: "contents of first.txt" });
    expect(after.get(["bbbb-2"])[0].content).toMatchObject({ kind: "image", base64: "QUJD" });
  });

  it("are gone for good once removed", async () => {
    const store = createDocumentStore(() => dir);
    store.add(doc("aaaa-1", "a.txt"));
    store.add(doc("bbbb-2", "b.txt"));
    store.remove("aaaa-1");

    expect(restart().list().map((d) => d.name)).toEqual(["b.txt"]);
    expect(await readdir(dir)).toEqual(["bbbb-2.json"]);
  });

  it("can all be deleted at once", () => {
    const store = createDocumentStore(() => dir);
    store.add(doc("aaaa-1", "a.txt"));
    store.clearAll();
    expect(store.list()).toEqual([]);
    expect(restart().list()).toEqual([]);
  });

  it("skips a damaged file and still loads the rest", async () => {
    const store = createDocumentStore(() => dir);
    store.add(doc("aaaa-1", "good.txt"));
    await writeFile(join(dir, "cccc-3.json"), "{ not json");
    await writeFile(join(dir, "dddd-4.json"), JSON.stringify({ meta: { id: "dddd-4" } }));
    expect(restart().list().map((d) => d.name)).toEqual(["good.txt"]);
  });

  it("never writes outside its folder, whatever the id", async () => {
    const store = createDocumentStore(() => join(dir, "docs"));
    store.add(doc("../escape", "evil.txt"));
    store.remove("../escape");
    expect(await readdir(dir)).toEqual([]); // the folder was never even created
  });

  it("starts empty when nothing has been saved", () => {
    expect(createDocumentStore(() => join(dir, "missing")).list()).toEqual([]);
  });
});
