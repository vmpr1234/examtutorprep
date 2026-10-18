import { describe, expect, it } from "vitest";
import {
  computeScore,
  findQuestionIndex,
  guessRoleFromName,
  normaliseQuestions,
  skippedResult,
  toMarkResult,
} from "../src/lib/marking";
import type { ExtractOutput } from "../src/lib/schemas";
import type { ExamQuestion, MarkResult } from "../src/lib/types";

type Raw = ExtractOutput["questions"][number];
const raw = (over: Partial<Raw>): Raw => ({
  id: "1",
  text: "Solve x + 1 = 2",
  marks: 2,
  marksEstimated: false,
  topic: "Algebra",
  criteria: [
    { description: "Method", marks: 1 },
    { description: "Answer", marks: 1 },
  ],
  modelSolution: "x = 1",
  ...over,
});

export function question(over: Partial<ExamQuestion> = {}): ExamQuestion {
  return {
    uid: "1:1",
    id: "1",
    sourceDocId: "paper",
    text: "Q",
    marks: 4,
    marksEstimated: false,
    topic: "Algebra",
    criteria: [
      { description: "Correct formula", marks: 1 },
      { description: "Method", marks: 2 },
      { description: "Final answer", marks: 1 },
    ],
    modelSolution: "...",
    ...over,
  };
}

describe("normaliseQuestions", () => {
  it("makes uids unique within and across papers and strips Q prefixes", () => {
    const taken = new Set<string>();
    const a = normaliseQuestions({ questions: [raw({ id: "Q3b" }), raw({ id: "3b" })] }, "p1", 1, taken);
    const b = normaliseQuestions({ questions: [raw({ id: "3b" })] }, "p2", 2, taken);
    expect(a.map((q) => q.id)).toEqual(["3b", "3b"]);
    expect([...a, ...b].map((q) => q.uid)).toEqual(["1:3b", "1:3b#2", "2:3b"]);
    expect(b[0].sourceDocId).toBe("p2");
  });

  it("keeps a printed total by adjusting the largest criterion", () => {
    const [q] = normaliseQuestions(
      {
        questions: [
          raw({
            marks: 5,
            criteria: [
              { description: "A", marks: 1 },
              { description: "B", marks: 3 },
            ],
          }),
        ],
      },
      "p",
      1,
      new Set(),
    );
    expect(q.marks).toBe(5);
    expect(q.criteria.map((c) => c.marks)).toEqual([1, 4]);
  });

  it("trusts the criteria when the total was only estimated", () => {
    const [q] = normaliseQuestions({ questions: [raw({ marks: 5, marksEstimated: true })] }, "p", 1, new Set());
    expect(q.marks).toBe(2);
    expect(q.marksEstimated).toBe(true);
  });

  it("adds a single criterion when none were given and drops empty ones", () => {
    const [q] = normaliseQuestions(
      { questions: [raw({ marks: 3, criteria: [{ description: " ", marks: 2 }], topic: "" })] },
      "p",
      1,
      new Set(),
    );
    expect(q.criteria).toEqual([{ description: "Correct answer with valid working", marks: 3 }]);
    expect(q.topic).toBe("General");
  });
});

describe("toMarkResult", () => {
  it("totals marks in code, clamps them, and derives the verdict", () => {
    const result = toMarkResult(
      question(),
      {
        criteria: [
          { number: 1, marksAwarded: 5 }, // clamped to 1
          { number: 2, marksAwarded: 1 },
          { number: 99, marksAwarded: 3 }, // unknown criterion ignored
        ],
        whatWentWell: " Good formula. ",
        whatWentWrong: "Arithmetic slip.",
      },
      undefined,
      false,
    );
    expect(result.marksAwarded).toBe(2);
    expect(result.verdict).toBe("partial");
    expect(result.criteria.map((c) => [c.marks, c.available, c.met])).toEqual([
      [1, 1, true],
      [1, 2, false],
      [0, 1, false],
    ]);
    expect(result.whatWentWell).toBe("Good formula.");
    expect(result.attempts).toBe(1);
  });

  it("marks full and zero scores as correct and incorrect", () => {
    const full = toMarkResult(
      question(),
      { criteria: [1, 2, 3].map((n) => ({ number: n, marksAwarded: 9 })), whatWentWell: "", whatWentWrong: "" },
      undefined,
      false,
    );
    expect(full.verdict).toBe("correct");
    expect(full.marksAwarded).toBe(4);

    const none = toMarkResult(question(), { criteria: [], whatWentWell: "", whatWentWrong: "" }, undefined, false);
    expect(none.verdict).toBe("incorrect");
  });

  it("counts attempts and remembers hints across retries", () => {
    const first = toMarkResult(question(), { criteria: [], whatWentWell: "", whatWentWrong: "" }, undefined, true);
    const second = toMarkResult(question(), { criteria: [], whatWentWell: "", whatWentWrong: "" }, first, false);
    expect(second.attempts).toBe(2);
    expect(second.hintUsed).toBe(true);
  });
});

describe("computeScore", () => {
  it("counts unanswered questions as zero and ranks weakest topics first", () => {
    const qs = [
      question({ uid: "a", topic: "Algebra", marks: 4 }),
      question({ uid: "b", topic: "Geometry", marks: 6 }),
      question({ uid: "c", topic: "algebra", marks: 2 }),
      question({ uid: "d", topic: "Calculus", marks: 3 }),
    ];
    const results: Record<string, MarkResult> = {
      a: { ...skippedResult(qs[0], false), verdict: "partial", marksAwarded: 3 },
      b: { ...skippedResult(qs[1], false), verdict: "partial", marksAwarded: 2 },
      d: { ...skippedResult(qs[3], false), verdict: "correct", marksAwarded: 3 },
    };
    const score = computeScore(qs, results);
    expect(score).toMatchObject({ totalMarks: 15, marksAwarded: 8, percentage: 53 });
    expect(score.weakTopics.map((t) => [t.topic, t.marksLost])).toEqual([
      ["Geometry", 4],
      ["Algebra", 3],
    ]);
  });
});

describe("findQuestionIndex", () => {
  const qs = ["1a", "1b", "2", "3a(i)", "31"].map((id) => question({ uid: id, id }));
  it.each([
    ["1b", 1],
    ["Q2", 2],
    ["question 3a(i)", 3],
    ["3", 3], // first part of question 3, not question 31
    ["31", 4],
    ["7", -1],
    ["", -1],
  ])("%s → %i", (typed, index) => {
    expect(findQuestionIndex(qs, typed)).toBe(index);
  });
});

describe("guessRoleFromName", () => {
  it.each([
    ["2023 Physics Paper 1.pdf", "exam"],
    ["2023 Physics Mark Scheme.pdf", "guide"],
    ["answers-ch3.docx", "guide"],
    ["Chapter 3 notes.md", "notes"],
    ["revision summary.txt", "notes"],
  ])("%s → %s", (name, role) => {
    expect(guessRoleFromName(name)).toBe(role);
  });
});
