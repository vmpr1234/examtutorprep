import Anthropic from "@anthropic-ai/sdk";
import { DocumentsTooLargeError } from "./content";

export class MissingApiKeyError extends Error {
  constructor() {
    super("Add your Anthropic API key in Settings to start chatting.");
  }
}

export class RefusalError extends Error {
  constructor() {
    super("The assistant couldn't help with that request. Try rephrasing it.");
  }
}

/** Maps any error from an AI call to a message that's safe to show the student. */
export function friendlyError(error: unknown): string {
  if (
    error instanceof MissingApiKeyError ||
    error instanceof RefusalError ||
    error instanceof DocumentsTooLargeError
  ) {
    return error.message;
  }
  // Most specific first: every API error class extends APIError.
  if (error instanceof Anthropic.AuthenticationError) {
    return "Your API key was rejected. Check it in Settings.";
  }
  if (error instanceof Anthropic.PermissionDeniedError) {
    return "Your API key doesn't have access to this model.";
  }
  if (error instanceof Anthropic.RateLimitError) {
    return "Too many requests right now, even after retrying. Wait a minute and try again.";
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return "Couldn't reach the Anthropic API. Check your internet connection.";
  }
  if (error instanceof Anthropic.APIError) {
    if (error.status === 413) {
      return "Your documents are too large to send together. Remove one or two and try again.";
    }
    if (error.status === 400) return `The request was rejected: ${error.message}`;
    if (error.status === 529 || (error.status ?? 0) >= 500) {
      return "The AI service is busy or unavailable. Try again in a moment.";
    }
    return `Something went wrong talking to the AI service (error ${error.status}).`;
  }
  return "Something unexpected went wrong. Try again.";
}

export function isAbort(error: unknown): boolean {
  return error instanceof Anthropic.APIUserAbortError;
}
