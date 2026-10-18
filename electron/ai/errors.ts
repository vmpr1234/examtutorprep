import Anthropic from "@anthropic-ai/sdk";

/** An error whose message is written for the student and safe to show as-is. */
export class UserFacingError extends Error {}

export class MissingApiKeyError extends UserFacingError {
  constructor() {
    super("Add your Anthropic API key in Settings to start chatting.");
  }
}

export class RefusalError extends UserFacingError {
  constructor() {
    super("The assistant couldn't help with that request. Try rephrasing it.");
  }
}

/** The model's output still didn't match the schema after a retry. */
export class InvalidOutputError extends UserFacingError {
  constructor() {
    super("The assistant's response couldn't be read. Try again.");
  }
}

/** Thrown when the documents can't fit in a single request. */
export class DocumentsTooLargeError extends UserFacingError {
  constructor() {
    super("Your documents are too large to send together. Remove one or two and try again.");
  }
}

/** Maps any error from an AI call to a message that's safe to show the student. */
export function friendlyError(error: unknown): string {
  if (error instanceof UserFacingError) return error.message;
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
    if (error.status === 413) return new DocumentsTooLargeError().message;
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
