import type Anthropic from "@anthropic-ai/sdk";
import type { ChatTurn } from "../../src/lib/types";
import type { ParsedDoc } from "../documents/parse";
import { getClient } from "./client";
import { FALLBACK_BETA, MODEL, TASKS } from "./config";
import { buildMessages } from "./content";
import { RefusalError } from "./errors";
import { sideQuestionNote, TUTOR_SYSTEM_PROMPT } from "./prompts";

/**
 * Normal tutor chat. Streams text through onText and resolves when the reply
 * is complete. Pass currentQuestionId while a Marking Mode question is open
 * so side questions don't give its answer away.
 */
export async function chat(
  turns: ChatTurn[],
  documents: ParsedDoc[],
  onText: (text: string) => void,
  signal: AbortSignal,
  currentQuestionId?: string,
): Promise<void> {
  const client = await getClient();
  const messages: Anthropic.Beta.BetaMessageParam[] = buildMessages(turns, documents);
  if (currentQuestionId) {
    // A trailing system message leaves the cached prefix (system prompt,
    // documents, history) untouched.
    messages.push({ role: "system", content: sideQuestionNote(currentQuestionId) });
  }

  const stream = client.beta.messages.stream(
    {
      model: MODEL,
      max_tokens: TASKS.chat.maxTokens,
      system: TUTOR_SYSTEM_PROMPT,
      // Explicit breakpoint after the documents (see content.ts), plus
      // automatic caching of the growing conversation history.
      cache_control: { type: "ephemeral" },
      output_config: { effort: TASKS.chat.effort },
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      messages,
    },
    { signal },
  );
  stream.on("text", onText);

  const message = await stream.finalMessage();
  if (message.stop_reason === "refusal") throw new RefusalError();
}
