// Single place to change the model and request-wide settings.

export const MODEL = "claude-sonnet-5-5";

const CHAT_MAX_TOKENS = 64000;

type Effort = "low" | "medium" | "high";

/**
 * Per-task output limits and reasoning effort. Extraction and marking are
 * where accuracy matters most; classification and hints are simple.
 */
export const TASKS = {
  chat: { maxTokens: CHAT_MAX_TOKENS, effort: "medium" },
  classify: { maxTokens: 4000, effort: "low" },
  extract: { maxTokens: 64000, effort: "high" },
  mark: { maxTokens: 16000, effort: "high" },
  hint: { maxTokens: 4000, effort: "low" },
  summarise: { maxTokens: 16000, effort: "medium" },
  context: { maxTokens: 2000, effort: "low" },
  categorise: { maxTokens: 6000, effort: "low" },
  material: { maxTokens: 16000, effort: "medium" },
  differentiate: { maxTokens: 32000, effort: "medium" },
  markWork: { maxTokens: 16000, effort: "high" },
} satisfies Record<string, { maxTokens: number; effort: Effort }>;

/**
 * Server-side refusal fallback: if a safety classifier declines a request
 * (false positives happen, e.g. on chemistry or biology exam content), the
 * API re-runs it on a fallback model inside the same call.
 */
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";

/** SDK-level retries with exponential backoff for 408/409/429/5xx and network errors. */
export const MAX_RETRIES = 4;

/** The API rejects requests over 32 MB; leave headroom for the conversation. */
export const MAX_REQUEST_BYTES = 30 * 1024 * 1024;
