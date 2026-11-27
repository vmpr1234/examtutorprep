import Anthropic from "@anthropic-ai/sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ParsedDoc } from "../electron/documents/parse";
import type { ExamQuestion } from "../src/lib/types";

const stream = vi.fn();

vi.mock("../electron/ai/client", () => ({
  getClient: async () => ({ beta: { messages: { stream } } }),
}));

const { extractQuestions, markAnswer, summariseResults, classifyDocuments } = await import("../electron/ai/marking");
const { deriveContext } = await import("../electron/ai/context");
const { InvalidOutputError } = await import("../electron/ai/errors");

/** A stand-in for the SDK's MessageStream with a parsed structured output. */
function reply(parsed: unknown, stopReason = "end_turn") {
  return { finalMessage: async () => ({ stop_reason: stopReason, parsed_output: parsed, content: [] }) };
}

const doc = (id: string, name: string): ParsedDoc => ({
  meta: { id, name, type: "txt" },
  content: { kind: "text", text: `contents of ${name}` },
});

const extracted = (ids: string[]) => ({
  questions: ids.map((id) => ({
    id,
    text: `Question ${id}`,
    marks: 2,
    marksEstimated: false,
    topic: "Algebra",
    criteria: [{ description: "Answer", marks: 2 }],
    modelSolution: "x = 1",
  })),
});

const question: ExamQuestion = {
  uid: "1:1",
  id: "1",
  sourceDocId: "p",
  text: "Solve x + 1 = 2",
  marks: 2,
  marksEstimated: false,
  topic: "Algebra",
  criteria: [{ description: "Answer", marks: 2 }],
  modelSolution: "x = 1",
};

beforeEach(() => {
  stream.mockReset();
});

describe("structured calls", () => {
  it("retries once on invalid output, then succeeds", async () => {
    stream.mockReturnValueOnce(reply({ wrong: true })).mockReturnValueOnce(reply(extracted(["1"])));
    const qs = await extractQuestions([doc("p", "paper.txt")], []);
    expect(qs).toHaveLength(1);
    expect(stream).toHaveBeenCalledTimes(2);
  });

  it("retries a truncated reply, then gives up with a friendly error", async () => {
    stream.mockReturnValue(reply(extracted(["1"]), "max_tokens"));
    await expect(extractQuestions([doc("p", "paper.txt")], [])).rejects.toThrow(InvalidOutputError);
    expect(stream).toHaveBeenCalledTimes(2);
  });

  it("doesn't retry API errors (the SDK already did)", async () => {
    stream.mockImplementation(() => {
      throw new Anthropic.AuthenticationError(401, undefined, "bad key", new Headers());
    });
    await expect(extractQuestions([doc("p", "paper.txt")], [])).rejects.toThrow(Anthropic.AuthenticationError);
    expect(stream).toHaveBeenCalledTimes(1);
  });
});

describe("extractQuestions", () => {
  it("keeps the chosen paper order, sends guides with each paper, and makes uids unique", async () => {
    stream.mockImplementation((params) => {
      const paper = params.messages[0].content[0].title as string;
      return reply(extracted(paper === "second.txt" ? ["1"] : ["1", "2"]));
    });
    const qs = await extractQuestions([doc("b", "second.txt"), doc("a", "first.txt")], [doc("g", "scheme.txt")]);

    expect(qs.map((q) => [q.sourceDocId, q.uid])).toEqual([
      ["b", "1:1"],
      ["a", "2:1"],
      ["a", "2:2"],
    ]);
    const titles = stream.mock.calls[0][0].messages[0].content.map((b: { title?: string }) => b.title);
    expect(titles).toContain("scheme.txt");
    expect(stream.mock.calls[0][0].output_config.format).toBeDefined();
  });

  it("explains when a paper has no questions", async () => {
    stream.mockReturnValue(reply({ questions: [] }));
    await expect(extractQuestions([doc("p", "notes.txt")], [])).rejects.toThrow(/No questions were found in "notes.txt"/);
  });
});

describe("markAnswer", () => {
  it("sends criteria, attached images and the answer in tags", async () => {
    stream.mockReturnValue(reply({ criteria: [{ number: 1, marksAwarded: 2 }], whatWentWell: "Yes", whatWentWrong: "" }));
    await markAnswer(question, "x = 1", [{ mediaType: "image/jpeg", base64: "AAAA" }], [doc("p", "paper.txt")]);

    const content = stream.mock.calls[0][0].messages[0].content;
    expect(content.map((b: { type: string }) => b.type)).toEqual(["document", "text", "image", "text"]);
    expect(content[1].text).toContain("1. Answer (2 marks)");
    expect(content[3].text).toContain("<student_answer>\nx = 1\n</student_answer>");
    expect(content[3].text).toContain("attached 1 image");
  });
});

describe("summariseResults", () => {
  it("computes the score in code and matches suggestions to topics", async () => {
    stream.mockReturnValue(
      reply({ overview: "Keep going.", suggestions: [{ topic: "algebra", suggestion: "Practise rearranging." }] }),
    );
    const summary = await summariseResults(
      [question],
      {
        "1:1": {
          questionId: "1:1",
          verdict: "partial",
          marksAwarded: 1,
          criteria: [],
          whatWentWell: "",
          whatWentWrong: "",
          attempts: 1,
          hintUsed: false,
        },
      },
      [],
    );
    expect(summary).toEqual({
      totalMarks: 2,
      marksAwarded: 1,
      percentage: 50,
      overview: "Keep going.",
      topicsToRevise: [{ topic: "Algebra", marksLost: 1, suggestion: "Practise rearranging." }],
    });
  });
});

describe("classifyDocuments", () => {
  it("falls back to a name-based guess for documents the model skips", async () => {
    stream.mockReturnValue(reply({ documents: [{ number: 1, role: "notes" }] }));
    const roles = await classifyDocuments([doc("a", "anything.txt"), doc("b", "Mark Scheme.pdf")]);
    expect(roles).toEqual([
      { docId: "a", role: "notes" },
      { docId: "b", role: "guide" },
    ]);
  });
});

describe("deriveContext", () => {
  beforeEach(() => stream.mockReset());

  it("returns trimmed facts without bullets, capped at five", async () => {
    stream.mockReturnValue(reply({ facts: ["- Studies A-level maths.", "  ", "* Struggles with integration.", "a", "b", "c", "d"] }));
    const facts = await deriveContext([doc("d1", "homework.txt")], "lesson", "- Teaches maths.");

    expect(facts).toEqual(["Studies A-level maths.", "Struggles with integration.", "a", "b", "c"]);
    const prompt = stream.mock.calls[0][0].messages[0].content.at(-1).text;
    expect(prompt).toContain("The user is a tutor");
    expect(prompt).toContain("- Teaches maths.");
  });
});
