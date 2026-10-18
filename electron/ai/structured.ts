import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { getClient } from "./client";
import { FALLBACK_BETA, MODEL, TASKS } from "./config";
import { InvalidOutputError, RefusalError } from "./errors";

type Task = keyof typeof TASKS;

interface Request {
  task: Task;
  system: string;
  messages: Anthropic.Beta.BetaMessageParam[];
}

function baseParams({ task, system, messages }: Request) {
  return {
    model: MODEL,
    max_tokens: TASKS[task].maxTokens,
    system,
    messages,
    betas: [FALLBACK_BETA],
    fallbacks: "default" as const,
  };
}

/**
 * Runs a request whose reply must match `schema`. Streams (long outputs would
 * otherwise risk HTTP timeouts), validates the parsed JSON with zod, and
 * retries once if the output is invalid or truncated.
 */
export async function structuredCall<T>(schema: z.ZodType<T>, request: Request): Promise<T> {
  const client = await getClient();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const stream = client.beta.messages.stream({
        ...baseParams(request),
        output_config: { effort: TASKS[request.task].effort, format: betaZodOutputFormat(schema) },
      });
      const message = await stream.finalMessage();
      if (message.stop_reason === "refusal") throw new RefusalError();
      if (message.stop_reason !== "max_tokens") {
        const parsed = schema.safeParse(message.parsed_output);
        if (parsed.success) return parsed.data;
      }
    } catch (error) {
      // API, network and refusal errors aren't fixed by retrying here (the
      // SDK already retries transient failures); parse errors might be.
      if (error instanceof Anthropic.APIError || error instanceof RefusalError) throw error;
    }
  }
  throw new InvalidOutputError();
}

/** Runs a request for a short plain-text reply. */
export async function textCall(request: Request): Promise<string> {
  const client = await getClient();
  const message = await client.beta.messages
    .stream({ ...baseParams(request), output_config: { effort: TASKS[request.task].effort } })
    .finalMessage();
  if (message.stop_reason === "refusal") throw new RefusalError();
  const text = message.content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("")
    .trim();
  if (!text) throw new InvalidOutputError();
  return text;
}
