import { categoriseOutputSchema } from "../../src/lib/schemas";
import type { DocInsight, Section } from "../../src/lib/types";
import type { ParsedDoc } from "../documents/parse";
import { userMessageWithDocs } from "./content";
import { CATEGORISE_SYSTEM_PROMPT } from "./prompts";
import { structuredCall } from "./structured";

/** Summarises each document and suggests where it belongs. Documents the model skips are left out. */
export async function categoriseDocuments(docs: ParsedDoc[], folders: string[], section: Section): Promise<DocInsight[]> {
  const list = docs.map((d, i) => `${i + 1}. ${d.meta.name}`).join("\n");
  const existing = folders.length ? folders.map((f) => `- ${f}`).join("\n") : "(none yet)";
  const output = await structuredCall(categoriseOutputSchema, {
    task: "categorise",
    system: CATEGORISE_SYSTEM_PROMPT,
    messages: [
      userMessageWithDocs(
        docs,
        `The documents above, in order, are:\n${list}\n\nThey were uploaded in the "${section}" section.\nExisting folders:\n${existing}\n\nDescribe each document.`,
      ),
    ],
  });
  return output.documents.flatMap((d) => {
    const doc = docs[d.number - 1];
    if (!doc) return [];
    return [
      {
        docId: doc.meta.id,
        summary: d.summary.trim(),
        usage: d.usage.trim(),
        sections: [...new Set(d.sections)],
        folder: d.folder.trim().slice(0, 40),
      },
    ];
  });
}
