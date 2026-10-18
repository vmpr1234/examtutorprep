import { describe, expect, it } from "vitest";
import { toApiTurns, type ChatMessage } from "../src/lib/chat";
import { normaliseMathDelimiters } from "../src/lib/markdown";

const msg = (role: ChatMessage["role"], content: string, status: ChatMessage["status"] = "done"): ChatMessage => ({
  id: Math.random().toString(),
  seq: 0,
  role,
  content,
  status,
});

describe("toApiTurns", () => {
  it("passes an alternating conversation through", () => {
    expect(toApiTurns([msg("user", "a"), msg("assistant", "b"), msg("user", "c")])).toEqual([
      { role: "user", content: "a" },
      { role: "assistant", content: "b" },
      { role: "user", content: "c" },
    ]);
  });

  it("drops failed and empty replies and merges the user turns around them", () => {
    const turns = toApiTurns([
      msg("user", "first"),
      msg("assistant", "", "error"),
      msg("user", "second"),
      msg("assistant", "   ", "done"),
      msg("user", "third"),
    ]);
    expect(turns).toEqual([{ role: "user", content: "first\n\nsecond\n\nthird" }]);
  });

  it("keeps a partial reply that was stopped", () => {
    const turns = toApiTurns([msg("user", "q"), msg("assistant", "partial answer"), msg("user", "go on")]);
    expect(turns.map((t) => t.role)).toEqual(["user", "assistant", "user"]);
  });
});

describe("normaliseMathDelimiters", () => {
  it("converts \\( \\) and \\[ \\] to dollar delimiters", () => {
    expect(normaliseMathDelimiters("Area is \\(\\pi r^2\\).")).toBe("Area is $\\pi r^2$.");
    expect(normaliseMathDelimiters("\\[\nE = mc^2\n\\]")).toBe("$$\nE = mc^2\n$$");
  });

  it("leaves code untouched", () => {
    const code = "```latex\n\\[ x \\]\n```\nand `\\(y\\)`";
    expect(normaliseMathDelimiters(code)).toBe(code);
  });
});
