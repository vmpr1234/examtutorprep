import type Anthropic from "@anthropic-ai/sdk";
import type { ChatTurn } from "../../src/lib/types";
import type { ParsedDoc } from "../documents/parse";
import { MAX_REQUEST_BYTES } from "./config";
import { DocumentsTooLargeError } from "./errors";

type ContentBlock =
  | Anthropic.Beta.BetaRequestDocumentBlock
  | Anthropic.Beta.BetaTextBlockParam
  | Anthropic.Beta.BetaImageBlockParam;
type MessageParam = Anthropic.Beta.BetaMessageParam;

/**
 * Converts parsed documents into content blocks. The last block carries a
 * cache breakpoint: documents are identical on every call in a session, so
 * everything up to here is served from the prompt cache after the first call.
 */
export function documentBlocks(docs: ParsedDoc[]): ContentBlock[] {
  const blocks: ContentBlock[] = docs.flatMap((doc): ContentBlock[] => {
    const { content, meta } = doc;
    switch (content.kind) {
      case "pdf":
        return [
          {
            type: "document",
            title: meta.name,
            source: { type: "base64", media_type: "application/pdf", data: content.base64 },
          },
        ];
      case "text":
        return [
          {
            type: "document",
            title: meta.name,
            source: { type: "text", media_type: "text/plain", data: content.text },
          },
        ];
      case "image":
        // Image blocks have no title, so label them for the model.
        return [
          { type: "text", text: `Document: ${meta.name}` },
          {
            type: "image",
            source: { type: "base64", media_type: content.mediaType, data: content.base64 },
          },
        ];
    }
  });

  const last = blocks.at(-1);
  if (last) last.cache_control = { type: "ephemeral" };
  return blocks;
}

/**
 * Builds the messages array: documents first (stable, cacheable prefix),
 * attached to the first user turn, then the conversation.
 */
export function buildMessages(turns: ChatTurn[], docs: ParsedDoc[]): MessageParam[] {
  assertFitsInRequest(docs);
  const messages: MessageParam[] = turns.map((t) => ({ role: t.role, content: t.content }));
  if (docs.length > 0 && messages.length > 0) {
    const first = turns[0];
    messages[0] = {
      role: first.role,
      content: [...documentBlocks(docs), { type: "text", text: first.content }],
    };
  }
  return messages;
}

/** A single user message: documents (cached) followed by the task text. */
export function userMessageWithDocs(docs: ParsedDoc[], text: string): MessageParam {
  assertFitsInRequest(docs);
  return { role: "user", content: [...documentBlocks(docs), { type: "text", text }] };
}

function assertFitsInRequest(docs: ParsedDoc[]): void {
  const bytes = docs.reduce((sum, { content }) => {
    return sum + (content.kind === "text" ? Buffer.byteLength(content.text) : content.base64.length);
  }, 0);
  if (bytes > MAX_REQUEST_BYTES) {
    throw new DocumentsTooLargeError();
  }
}
