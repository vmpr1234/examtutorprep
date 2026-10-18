// AI functions used by the main process, each with its own system prompt.

export { chat } from "./chat";
export { classifyDocuments, extractQuestions, giveHint, markAnswer, summariseResults } from "./marking";
export { friendlyError, isAbort } from "./errors";
export { clientForKey } from "./client";
