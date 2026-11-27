import Anthropic from "@anthropic-ai/sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ParsedDoc } from "../electron/documents/parse";

const stream = vi.fn();

vi.mock("../electron/ai/client", () => ({
  getClient: async () => ({ beta: { messages: { stream } } }),
}));

const { chat } = await import("../electron/ai/chat");
const { MODEL } = await import("../electron/ai/config");
const { friendlyError, RefusalError } = await import("../electron/ai/errors");

/** A minimal stand-in for the SDK's MessageStream. */
function fakeStream(chunks: string[], stopReason = "end_turn") {
  const listeners: ((text: string) => void)[] = [];
  return {
    on(event: string, listener: (text: string) => void) {
      if (event === "text") listeners.push(listener);
      return this;
    },
    async finalMessage() {
      for (const chunk of chunks) listeners.forEach((l) => l(chunk));
      return { stop_reason: stopReason };
    },
  };
}

const notes: ParsedDoc = {
  meta: { id: "n", name: "notes.txt", type: "txt" },
  content: { kind: "text", text: "Newton's laws" },
};

beforeEach(() => {
  stream.mockReset();
});

describe("chat", () => {
  it("streams text and sends documents with caching", async () => {
    stream.mockReturnValue(fakeStream(["Hello", " there"]));
    const received: string[] = [];

    await chat([{ role: "user", content: "Quiz me" }], [notes], (t) => received.push(t), new AbortController().signal);

    expect(received.join("")).toBe("Hello there");
    const [params, options] = stream.mock.calls[0];
    expect(params).toMatchObject({ model: MODEL, cache_control: { type: "ephemeral" }, fallbacks: "default" });
    expect(params.messages[0].content[0]).toMatchObject({
      type: "document",
      title: "notes.txt",
      cache_control: { type: "ephemeral" },
    });
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it("adds a trailing system note for side questions during an exam", async () => {
    stream.mockReturnValue(fakeStream(["Sure"]));
    await chat([{ role: "user", content: "What does 'net force' mean?" }], [notes], () => {}, new AbortController().signal, "3b");

    const { messages } = stream.mock.calls[0][0];
    expect(messages.at(-1)).toMatchObject({ role: "system" });
    expect(messages.at(-1).content).toContain("question 3b");
    // The cached prefix (documents in the first user turn) is untouched.
    expect(messages[0].content[0]).toMatchObject({ type: "document" });
  });

  it("adds the lesson prompt and the user's focus and context", async () => {
    stream.mockReturnValue(fakeStream(["ok"]));
    await chat([{ role: "user", content: "Summarise" }], [], () => {}, new AbortController().signal, undefined, {
      section: "lesson",
      focus: "Focus on algebra errors.",
      context: "- Teaches GCSE maths.",
    });

    const { system } = stream.mock.calls[0][0];
    expect(system).toContain("prepare for their next lesson");
    expect(system).toContain("<focus>\nFocus on algebra errors.\n</focus>");
    expect(system).toContain("<context>\n- Teaches GCSE maths.\n</context>");
  });

  it("leaves the exam prompt unchanged when focus and context are empty", async () => {
    stream.mockReturnValue(fakeStream(["ok"]));
    await chat([{ role: "user", content: "Hi" }], [], () => {}, new AbortController().signal);

    const { system } = stream.mock.calls[0][0];
    expect(system).toContain("supportive exam tutor");
    expect(system).not.toContain("<focus>");
  });

  it("raises a friendly error on refusal", async () => {
    stream.mockReturnValue(fakeStream([], "refusal"));
    await expect(chat([{ role: "user", content: "x" }], [], () => {}, new AbortController().signal)).rejects.toThrow(
      RefusalError,
    );
  });
});

describe("friendlyError", () => {
  it("maps API errors without leaking internals", () => {
    const headers = new Headers();
    expect(friendlyError(new Anthropic.AuthenticationError(401, undefined, "bad key", headers))).toMatch(/API key/);
    expect(friendlyError(new Anthropic.RateLimitError(429, undefined, "slow down", headers))).toMatch(/Too many/);
    expect(friendlyError(new Anthropic.APIConnectionError({ message: "offline" }))).toMatch(/internet/);
    expect(friendlyError(new Anthropic.InternalServerError(529, undefined, "overloaded", headers))).toMatch(/busy/);
    expect(friendlyError(new Error("secret details"))).not.toContain("secret");
  });
});
