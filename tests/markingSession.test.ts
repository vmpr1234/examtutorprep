import { describe, expect, it } from "vitest";
import { skippedResult } from "../src/lib/marking";
import * as S from "../src/lib/markingSession";
import type { ExamQuestion, MarkResult } from "../src/lib/types";

const questions: ExamQuestion[] = ["1", "2", "3", "4"].map((id) => ({
  uid: `1:${id}`,
  id,
  sourceDocId: "paper",
  text: `Question ${id}`,
  marks: 2,
  marksEstimated: false,
  topic: "Topic",
  criteria: [{ description: "Answer", marks: 2 }],
  modelSolution: "",
}));

const doc = { id: "paper", name: "paper.pdf", type: "pdf" as const };

function ready(): S.Session {
  return S.withQuestions(S.createSession("s", { exams: [doc], guides: [], notes: [] }), questions);
}

function mark(session: S.Session, verdict: MarkResult["verdict"], marks: number): S.Session {
  const q = S.currentQuestion(session)!;
  return S.recordMark(session, { ...skippedResult(q, false), verdict, marksAwarded: marks, attempts: 1 });
}

describe("marking session", () => {
  it("works through every question from Q1 and then summarises", () => {
    let s = S.startAt(ready(), 0);
    expect(s.phase).toBe("answering");
    for (const q of questions) {
      expect(S.currentQuestion(s)?.id).toBe(q.id);
      s = S.advance(mark(s, "correct", 2));
    }
    expect(s.phase).toBe("summarising");
  });

  it("offers the earlier questions after starting partway", () => {
    let s = S.startAt(ready(), 2);
    expect(S.currentQuestion(s)?.id).toBe("3");
    s = S.advance(mark(s, "correct", 2));
    s = S.advance(mark(s, "partial", 1));
    expect(s.phase).toBe("endOfPaper");

    s = S.goBackToEarlier(s);
    expect(s.round).toBe("earlier");
    expect(S.currentQuestion(s)?.id).toBe("1");
    s = S.advance(mark(s, "correct", 2));
    s = S.advance(mark(s, "correct", 2));
    // The earlier round doesn't loop back again.
    expect(s.phase).toBe("summarising");
  });

  it("skipping records 0 marks but keeps an earlier attempt's result", () => {
    let s = S.startAt(ready(), 0);
    const q1 = S.currentQuestion(s)!;
    s = S.skip(s, skippedResult(q1, false));
    expect(s.results[q1.uid].verdict).toBe("skipped");
    expect(S.currentQuestion(s)?.id).toBe("2");

    s = mark(s, "partial", 1);
    s = S.tryAgain(s);
    expect(s.phase).toBe("answering");
    expect(S.currentQuestion(s)?.id).toBe("2");
    s = S.skip(s, skippedResult(S.currentQuestion(s)!, false));
    expect(s.results["1:2"].verdict).toBe("partial");
  });

  it("retries everything that wasn't fully correct, including unanswered questions", () => {
    let s = S.startAt(ready(), 0);
    s = S.advance(mark(s, "correct", 2));
    s = S.advance(mark(s, "incorrect", 0));
    s = S.done(S.finish(s));

    const retry = S.retryIncorrect(s);
    expect(retry.queue).toEqual(["1:2", "1:3", "1:4"]);
    expect(retry.phase).toBe("answering");
    expect(retry.round).toBe("retry");
  });

  it("tracks hints per question", () => {
    let s = S.startAt(ready(), 0);
    expect(S.hintUsed(s, "1:1")).toBe(false);
    s = S.recordHint(s, "1:1", "Think about units.");
    expect(S.hintUsed(s, "1:1")).toBe(true);
    expect(s.hints["1:1"]).toEqual(["Think about units."]);
  });
});
