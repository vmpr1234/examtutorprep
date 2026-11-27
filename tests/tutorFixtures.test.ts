// Runs the real parser over the sample student pack in testdata/tutor-prep, and checks that the sample lesson log
// matches the session log file it was copied from. If someone edits the files, this tells them what broke.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseDocument } from "../electron/documents/parse";
import { folderFromName } from "../src/lib/workspace";
import { TEST_LOG } from "../src/lib/testPack";

const DIR = join(__dirname, "..", "testdata", "tutor-prep");
// The numbered sample files only (the folder also holds TEST_PLAN.md).
const files = readdirSync(DIR).filter((f) => /^\d\d_/.test(f)).sort();
const path = (prefix: string) => join(DIR, files.find((f) => f.startsWith(prefix)) as string);

describe("sample student pack", () => {
  it("has the ten files", () => {
    expect(files).toHaveLength(10);
    expect(files.map((f) => f.slice(0, 2))).toEqual(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10"]);
  });

  it.each(files)("%s parses", async (name) => {
    const doc = await parseDocument(join(DIR, name));
    expect(doc.meta.name).toBe(name);
    if (doc.content.kind === "text") expect(doc.content.text.trim().length).toBeGreaterThan(200);
    if (doc.content.kind === "pdf") expect(doc.content.base64.length).toBeGreaterThan(1000);
    if (doc.content.kind === "image") expect(doc.content.base64.length).toBeGreaterThan(1000);
  });

  it("reads each format as the right kind", async () => {
    const kinds = Object.fromEntries(await Promise.all(files.map(async (f) => [f.slice(0, 2), (await parseDocument(join(DIR, f))).content.kind])));
    expect(kinds).toMatchObject({
      "01": "text", // md
      "02": "text", // docx, read as text
      "03": "pdf",
      "04": "text",
      "05": "text",
      "06": "text",
      "07": "text",
      "08": "text",
      "09": "pdf",
      "10": "image", // photo of handwriting
    });
  });

  it("keeps the content the other tests and the manual checks rely on", async () => {
    const read = async (prefix: string) => {
      const c = (await parseDocument(path(prefix))).content;
      return c.kind === "text" ? c.text : "";
    };
    expect(await read("01")).toContain("Mia Hartley");
    expect(await read("05")).toContain("melatonin");
    expect(await read("07")).toContain("Experimental probability");
    expect(await read("02")).toMatch(/learning plan|term/i);
    expect(await read("08")).toMatch(/linear graph/i);
  });

  it("guesses a folder from each file name when the AI isn't available", () => {
    const folders = Object.fromEntries(files.map((f) => [f.slice(0, 2), folderFromName(f, f.endsWith(".png") ? "image" : "txt")]));
    expect(folders["03"]).toBe("Homework");
    expect(folders["07"]).toBe("Notes");
    expect(folders["10"]).toBe("Homework"); // "homework6" in the name
  });
});

describe("sample lesson log", () => {
  const MONTHS: Record<string, string> = { Sep: "09", Oct: "10", Nov: "11" };
  const text = readFileSync(path("06"), "utf8");
  const sessions = [...text.matchAll(/^## (\d+) (\w{3}) 2026: Session (\d+)/gm)].map((m) => ({
    date: `2026-${MONTHS[m[2]]}-${m[1].padStart(2, "0")}`,
    number: Number(m[3]),
  }));

  it("has one entry per session in 06_tutor_session_log.md, on the same dates", () => {
    expect(sessions).toHaveLength(TEST_LOG.length);
    expect(TEST_LOG.map((e) => e.date)).toEqual(sessions.map((s) => s.date));
  });

  it("copies what the file says went well", () => {
    expect(text).toContain("Liked the number-line picture");
    expect(TEST_LOG[0].wentWell).toContain("number-line");
    expect(text).toContain("Homework 6 (brackets)");
    expect(TEST_LOG[3].homework).toContain("Homework 6");
  });
});
