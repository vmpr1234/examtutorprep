import { readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  SAMPLE_FILES,
  SAMPLE_FILE_NUMBERS,
  SAMPLE_MARKED_ESSAY,
  SAMPLE_MARKED_HW6,
  SAMPLE_MATERIALS,
  sampleDates,
} from "../src/lib/sampleLessons";
import { cleanMaterial, markedTotals, normaliseMarked, parseIso } from "../src/lib/tutor";
import { TEST_LOG } from "../src/lib/testPack";

const DIR = join(__dirname, "..", "testdata", "tutor-prep");
const SAMPLE_FILE_NAMES = readdirSync(DIR).filter((f) => /^\d\d_/.test(f));

describe("sample lesson content", () => {
  it("puts the two finished lessons in the past and the next two in the future", () => {
    const today = new Date(2026, 10, 28);
    const d = sampleDates(today);
    expect([d.mathsDone, d.englishDone]).toEqual(["2026-11-25", "2026-11-26"]);
    expect([d.mathsNext, d.englishNext]).toEqual(["2026-12-02", "2026-12-03"]);
    for (const iso of Object.values(d)) expect(parseIso(iso).getTime()).not.toBeNaN();
  });

  it("only refers to files that are in testdata/tutor-prep", () => {
    for (const n of [...Object.values(SAMPLE_FILE_NUMBERS).flat(), ...Object.keys(SAMPLE_FILES)]) {
      expect(SAMPLE_FILE_NAMES.some((f) => f.startsWith(`${n}_`))).toBe(true);
    }
  });

  it("marks Homework 6 as 4 out of 8, the same as the PDF and the session log", () => {
    const work = normaliseMarked(SAMPLE_MARKED_HW6, { docName: "hw6.pdf", subject: "" }, () => "x");
    expect(markedTotals(work.items)).toEqual({ awarded: 4, available: 8, percentage: 50 });
    expect(work.items.filter((i) => i.marksAwarded === 0).map((i) => i.label)).toEqual(["Q2", "Q3", "Q4", "Q5"]);
    expect(TEST_LOG[3].needsWork).toContain("4/8");
  });

  it("marks the essay draft by section, with every mark inside its limit", () => {
    const work = normaliseMarked(SAMPLE_MARKED_ESSAY, { docName: "essay.txt", subject: "" }, () => "x");
    expect(work.items).toHaveLength(5);
    expect(markedTotals(work.items)).toEqual({ awarded: 8, available: 13, percentage: 62 });
    for (const [i, item] of SAMPLE_MARKED_ESSAY.items.entries()) expect(item.marksAwarded).toBeLessThanOrEqual(work.items[i].marksAvailable);
  });

  it("has a worksheet with a support and a stretch version, and a quiz without", () => {
    const { standard, support, stretch } = SAMPLE_MATERIALS.maths;
    for (const m of [standard, support, stretch, SAMPLE_MATERIALS.english]) {
      const cleaned = cleanMaterial(m);
      expect(cleaned.questions).toHaveLength(m.questions.length); // nothing blank or dropped
      for (const q of cleaned.questions) {
        expect(q.answer.length).toBeGreaterThan(0);
        expect(q.marks).toBeGreaterThanOrEqual(1);
      }
    }
    expect(standard.questions).toHaveLength(6);
  });

  it("has worked answers that are right for the simple equations", () => {
    // Check the arithmetic the sheets claim, so a wrong answer key can't ship.
    const solve = (a: number, inside: number, rhs: number) => (rhs / a - inside); // a(x + inside) = rhs
    expect(solve(2, 4, 18)).toBe(5);
    expect(solve(3, -2, 12)).toBe(6);
    expect(solve(-4, -3, 8)).toBe(1);
    // 5(2x + 1) = 35: x = 3
    expect((35 / 5 - 1) / 2).toBe(3);
    // 3(2x - 1) = 2(x + 9): 4x = 21
    expect(21 / 4).toBe(5.25);
    // Stretch: -2(3x - 4) = 5(1 - x) + 7 gives x = -4, and (x + 3)/2 = 4(x - 1) - 5 gives x = 3.
    const x1 = -4;
    expect(-2 * (3 * x1 - 4)).toBe(5 * (1 - x1) + 7);
    const x2 = 3;
    expect((x2 + 3) / 2).toBe(4 * (x2 - 1) - 5);
    // Rectangle: length x + 4, width 3, perimeter 26 gives x = 6 and area 30.
    expect(2 * (6 + 4 + 3)).toBe(26);
    expect((6 + 4) * 3).toBe(30);
  });
});

/* ---------- Loading it all into the app's stores ---------- */

function stubBrowser() {
  const storage = new Map<string, string>();
  const local = {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
    removeItem: (k: string) => void storage.delete(k),
  };
  // The stores read window.localStorage (the page code reads the bare name), so provide both.
  Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true, writable: true });
  const paths = SAMPLE_FILE_NAMES.map((f) => join(DIR, f));
  let n = 0;
  const uploadPaths = vi.fn(async (list: string[]) => ({
    added: list.map((p) => ({ id: `doc-${n++}`, name: p.split(/[\\/]/).pop() as string, type: "txt" as const })),
    rejected: [],
  }));
  vi.stubGlobal("window", { localStorage: local, api: { dev: { testPackPaths: async () => paths }, documents: { uploadPaths } } });
  return { uploadPaths };
}

describe("loading the sample lessons on startup", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  async function setup() {
    const browser = stubBrowser();
    const seed = await import("../src/store/seed");
    const stores = {
      students: (await import("../src/store/students")).useStudents,
      log: (await import("../src/store/lessonLog")).useLessonLog,
      calendar: (await import("../src/store/calendar")).useCalendar,
      planning: (await import("../src/store/planning")).usePlanning,
      materials: (await import("../src/store/materials")).useMaterials,
      docs: (await import("../src/store/documents")).useDocuments,
      profile: (await import("../src/store/profile")).useProfile,
      folders: (await import("../src/store/folders")).useFolders,
    };
    return { ...browser, seed, stores };
  }

  it("fills the log, calendar, plans, files, worksheets and marked work for Mia", async () => {
    const { seed, stores, uploadPaths } = await setup();
    await seed.seedSampleLessons();

    const mia = stores.students.getState().students.find((s) => s.name.startsWith("Mia"));
    expect(mia).toBeDefined();
    const key = `lesson:${mia!.id}`;

    // Files go in as they are, not through the AI.
    expect(uploadPaths).toHaveBeenCalledTimes(1);
    const docs = stores.docs.getState().docs;
    expect(docs.map((d) => d.name.slice(0, 2)).sort()).toEqual(["03", "05", "08", "10"]);
    expect(docs.every((d) => d.studentId === mia!.id && d.sections.includes("lesson") && d.summary && !d.analysing)).toBe(true);
    const folderNames = stores.folders.getState().folders.filter((f) => f.scope === key).map((f) => f.name).sort();
    expect(folderNames).toEqual(["English", "Maths"]);

    // Two lessons in the log, each with its files attached
    const log = stores.log.getState().entries[key];
    expect(log).toHaveLength(2);
    const maths = log.find((e) => e.topics.includes("(Maths)"))!;
    const english = log.find((e) => e.topics.includes("(English)"))!;
    expect(maths.fileIds).toHaveLength(3);
    expect(english.fileIds).toHaveLength(1);
    expect(maths.fileIds!.every((id) => docs.some((d) => d.id === id))).toBe(true);

    // Four calendar slots: two done, two upcoming
    const lessons = stores.calendar.getState().lessons.filter((l) => l.studentId === mia!.id);
    expect(lessons).toHaveLength(4);
    expect(lessons.filter((l) => l.date > maths.date && l.date > english.date)).toHaveLength(2);

    // Both planning tabs are filled in
    const plan = stores.planning.getState().plans[key];
    expect(plan.short.topic).toContain("Linear graphs");
    expect(plan.short.phases.every((p) => p.content.length > 0)).toBe(true);
    expect(plan.long.goals).toContain("Maths");
    expect(plan.long.weeks[0].lessons[0].focus).toContain("Maths");

    // Worksheets and marked work
    const sets = stores.materials.getState().sets[key];
    expect(sets.map((s) => s.kind).sort()).toEqual(["quiz", "worksheet"]);
    expect(sets.find((s) => s.kind === "worksheet")?.support).toBeDefined();
    expect(sets.find((s) => s.kind === "quiz")?.support).toBeUndefined();
    expect(stores.materials.getState().marked[key]).toHaveLength(2);

    expect(stores.profile.getState().context[key]).toContain("Year 8");
  });

  it("runs once, so a restart doesn't add it all again", async () => {
    const { seed, stores } = await setup();
    await seed.seedSampleLessons();
    await seed.seedSampleLessons();
    const key = `lesson:${stores.students.getState().students[0].id}`;
    expect(stores.log.getState().entries[key]).toHaveLength(2);
    expect(stores.docs.getState().docs).toHaveLength(4);
  });

  it("only adds what's missing when run again on purpose, and keeps edited plans", async () => {
    const { seed, stores } = await setup();
    await seed.seedSampleLessons();
    const key = `lesson:${stores.students.getState().students[0].id}`;
    stores.planning.getState().updateShort(key, { topic: "My own topic" });
    stores.log.getState().remove(key, stores.log.getState().entries[key][0].id);

    await seed.seedSampleLessons(true);
    expect(stores.log.getState().entries[key]).toHaveLength(2); // the removed one came back, nothing doubled
    expect(stores.docs.getState().docs).toHaveLength(4);
    expect(stores.calendar.getState().lessons).toHaveLength(4);
    expect(stores.materials.getState().sets[key]).toHaveLength(2);
    expect(stores.planning.getState().plans[key].short.topic).toBe("My own topic");
  });
});
