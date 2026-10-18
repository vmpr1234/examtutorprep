import type { ChatTurn } from "../../src/lib/types";
import type { ParsedDoc } from "../documents/parse";
import { getClient } from "./client";
import { CHAT_MAX_TOKENS, FALLBACK_BETA, MODEL } from "./config";
import { buildMessages } from "./content";
import { RefusalError } from "./errors";
import { TUTOR_SYSTEM_PROMPT } from "./prompts";

/** Normal tutor chat. Streams text through onText and resolves when the reply is complete. */
export async function chat(
  turns: ChatTurn[],
  documents: ParsedDoc[],
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const client = await getClient();
  const stream = client.beta.messages.stream(
    {
      model: MODEL,
      max_tokens: CHAT_MAX_TOKENS,
      system: TUTOR_SYSTEM_PROMPT,
      // Explicit breakpoint after the documents (see content.ts), plus
      // automatic caching of the growing conversation history.
      cache_control: { type: "ephemeral" },
      output_config: { effort: "medium" },
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      messages: buildMessages(turns, documents),
    },
    { signal },
  );
  stream.on("text", onText);

  const message = await stream.finalMessage();
  if (message.stop_reason === "refusal") throw new RefusalError();
}
