import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ParsedDoc } from "../electron/documents/parse";

const stream = vi.fn();

vi.mock("../electron/ai/client", () => ({
  getClient: async () => ({ beta: { messages: { stream } } }),
}));

const { differentiateMaterial, generateMaterial, markStudentWork } = await import("../electron/ai/materials");
const { UserFacingError } = await import("../electron/ai/errors");

function reply(parsed: unknown) {
  return { finalMessage: async () => ({ stop_reason: "end_turn", parsed_output: parsed, content: [] }) };
}

const doc = (id: string, name: string): ParsedDoc => ({
  meta: { id, name, type: "txt" },
  content: { kind: "text", text: `contents of ${name}` },
});

const question = (text: string, marks = 2) => ({ text, marks, answer: "x = 5", working: "2x + 8 = 18" });
const material = (title: string, n = 2) => ({ title, instructions: "Show every step.", questions: Array.from({ length: n }, (_, i) => question(`Q${i + 1}`)) });

const request = {
  kind: "worksheet" as const,
  topic: "Brackets",
  count: 2,
  level: "standard" as const,
  notes: "two word problems",
  docIds: [],
  studentContext: "Student: Mia\nNotes:\nDrops signs in brackets.",
};

/** Everything sent to the model in call `n`, as text, so a test can check what it was told. */
const sent = (n = 0) => JSON.stringify(stream.mock.calls[n][0]);

beforeEach(() => stream.mockReset());

describe("generateMaterial", () => {
  it("returns tidy material and tells the model the topic, level, count and student", async () => {
    stream.mockReturnValueOnce(reply(material("  Brackets  ")));
    const m = await generateMaterial(request, [doc("1", "01_student_profile.md")]);
    expect(m.title).toBe("Brackets");
    expect(m.questions).toHaveLength(2);
    const prompt = sent();
    expect(prompt).toContain("exactly 2 questions");
    expect(prompt).toContain("Topic: Brackets");
    expect(prompt).toContain("Level: standard");
    expect(prompt).toContain("two word problems");
    expect(prompt).toContain("Drops signs in brackets.");
    expect(prompt).toContain("01_student_profile.md");
  });

  it("sends only the documents it is given", async () => {
    stream.mockReturnValueOnce(reply(material("Quiz")));
    await generateMaterial({ ...request, kind: "quiz" }, [doc("1", "mia-homework.pdf")]);
    expect(sent()).toContain("mia-homework.pdf");
    expect(sent()).not.toContain("leo-homework.pdf");
    expect(sent()).toContain("quiz");
  });

  it("says so when no questions come back", async () => {
    stream.mockReturnValueOnce(reply({ title: "Empty", instructions: "", questions: [{ text: "  ", marks: 1, answer: "", working: "" }] }));
    await expect(generateMaterial(request, [])).rejects.toBeInstanceOf(UserFacingError);
  });
});

describe("differentiateMaterial", () => {
  it("returns a support and a stretch version of the material", async () => {
    stream.mockReturnValueOnce(reply({ support: material("Easier", 3), stretch: material("Harder", 3) }));
    const out = await differentiateMaterial({ material: material("Base", 3), docIds: [], studentContext: "Student: Mia" }, []);
    expect(out.support.title).toBe("Easier");
    expect(out.stretch.title).toBe("Harder");
    expect(sent()).toContain('\\"title\\":\\"Base\\"');
  });

  it("fails clearly when a version comes back empty", async () => {
    stream.mockReturnValueOnce(reply({ support: material("Easier", 0), stretch: material("Harder", 2) }));
    await expect(differentiateMaterial({ material: material("Base"), docIds: [], studentContext: "" }, [])).rejects.toBeInstanceOf(UserFacingError);
  });
});

describe("markStudentWork", () => {
  const marked = {
    overview: "Four of eight.",
    strengths: "Inverse operations.",
    nextSteps: "Expand brackets first.",
    items: [{ label: "Q1", studentAnswer: "x = 5", marksAwarded: 1, marksAvailable: 1, feedback: "Good." }],
  };

  it("marks against the guide when there is one", async () => {
    stream.mockReturnValueOnce(reply(marked));
    await markStudentWork({ workDocId: "w", guideDocId: "g", subject: "Maths", studentContext: "" }, doc("w", "hw6.pdf"), doc("g", "guide.pdf"));
    expect(sent()).toContain("guide.pdf");
    expect(sent()).toContain("Subject: Maths");
  });

  it("says no guide is attached when there is none", async () => {
    stream.mockReturnValueOnce(reply(marked));
    await markStudentWork({ workDocId: "w", subject: "", studentContext: "" }, doc("w", "essay.txt"), undefined);
    expect(sent()).toContain("No marking guide is attached");
  });

  it("says so when nothing could be marked", async () => {
    stream.mockReturnValueOnce(reply({ ...marked, items: [] }));
    await expect(markStudentWork({ workDocId: "w", subject: "", studentContext: "" }, doc("w", "blank.txt"), undefined)).rejects.toBeInstanceOf(UserFacingError);
  });
});
