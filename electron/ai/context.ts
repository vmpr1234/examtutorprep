import { contextOutputSchema } from "../../src/lib/schemas";
import type { Section } from "../../src/lib/types";
import type { ParsedDoc } from "../documents/parse";
import { userMessageWithDocs } from "./content";
import { CONTEXT_SYSTEM_PROMPT } from "./prompts";
import { structuredCall } from "./structured";

const WHO: Record<Section, string> = {
  exam: "The user is a student and these are their study documents. Note short facts about the student.",
  lesson:
    "The user is a tutor and these are their students' papers, homework, worksheets and lesson notes. Note short facts about the tutor and their students.",
};

/** Short facts about the user, picked up from newly uploaded documents. Facts already in `existing` are skipped. */
export async function deriveContext(docs: ParsedDoc[], section: Section, existing: string): Promise<string[]> {
  const output = await structuredCall(contextOutputSchema, {
    task: "context",
    system: CONTEXT_SYSTEM_PROMPT,
    messages: [
      userMessageWithDocs(
        docs,
        `${WHO[section]}\n\nNotes already recorded:\n${existing.trim() || "(none)"}\n\nList any new short facts.`,
      ),
    ],
  });
  return output.facts
    .map((f) => f.trim().replace(/^[-*\s]+/, ""))
    .filter(Boolean)
    .slice(0, 5);
}
