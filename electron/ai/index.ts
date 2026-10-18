// AI functions used by the main process. Marking Mode functions
// (classifyDocuments, extractQuestions, markAnswer, summariseResults) will
// live alongside chat here.

export { chat } from "./chat";
export { friendlyError, isAbort } from "./errors";
export { clientForKey } from "./client";
