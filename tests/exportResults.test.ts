import { describe, expect, it } from "vitest";
import { resultsToMarkdown } from "../src/lib/exportResults";
import { skippedResult } from "../src/lib/marking";
import type { ExamQuestion } from "../src/lib/types";

const q = (id: string, marks: number): ExamQuestion => ({
  uid: id,
  id,
  sourceDocId: "p",
  text: "",
  marks,
  marksEstimated: false,
  topic: "Forces",
  criteria: [{ description: "Answer", marks }],
  modelSolution: "",
});

describe("resultsToMarkdown", () => {
  it("includes score, topics and a per-question breakdown", () => {
    const questions = [q("1a", 3), q("1b", 2), q("2", 5)];
    const md = resultsToMarkdown(
      "physics.pdf",
      {
        totalMarks: 10,
        marksAwarded: 5.5,
        percentage: 55,
        overview: "Solid start.",
        topicsToRevise: [{ topic: "Forces", marksLost: 4.5, suggestion: "Redo the free-body diagram section." }],
      },
      questions,
      {
        "1a": {
          ...skippedResult(questions[0], true),
          verdict: "partial",
          marksAwarded: 2.5,
          whatWentWell: "Good diagram.",
          whatWentWrong: "Missed units.",
          attempts: 2,
        },
        "1b": skippedResult(questions[1], false),
      },
      new Date(2026, 9, 18),
    );

    expect(md).toContain("# Exam results: physics.pdf");
    expect(md).toContain("**Score: 5.5 / 10 (55%)**");
    expect(md).toContain("1. **Forces** (4.5 marks lost): Redo the free-body diagram section.");
    expect(md).toContain("### Q1a: 2.5 / 3 (Partially correct)");
    expect(md).toContain("*2 attempts, hint used*");
    expect(md).toContain("- **What went wrong:** Missed units.");
    expect(md).toContain("### Q1b: 0 / 2 (Skipped)");
    expect(md).toContain("### Q2: 0 / 5 (Not attempted)");
  });
});
