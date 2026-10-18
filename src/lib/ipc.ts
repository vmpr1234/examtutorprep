// The typed bridge between renderer and main. The preload script implements
// ExamPrepApi and exposes it as `window.api`; main registers a handler for
// each channel.

import type { ChatTurn, UploadedDoc } from "./types";

export const IPC = {
  hasApiKey: "settings:hasApiKey",
  setApiKey: "settings:setApiKey",
  clearApiKey: "settings:clearApiKey",
  pickAndUpload: "documents:pickAndUpload",
  uploadPaths: "documents:uploadPaths",
  removeDocument: "documents:remove",
  chatSend: "chat:send",
  chatCancel: "chat:cancel",
  chatEvent: "chat:event",
} as const;

export type Result = { ok: true } | { ok: false; error: string };

export interface UploadResult {
  added: UploadedDoc[];
  rejected: { name: string; reason: string }[];
}

export type ChatEvent =
  | { requestId: string; kind: "delta"; text: string }
  | { requestId: string; kind: "done" }
  | { requestId: string; kind: "error"; message: string };

export interface ChatRequest {
  requestId: string;
  docIds: string[];
  turns: ChatTurn[];
}

export interface ExamPrepApi {
  settings: {
    hasApiKey(): Promise<boolean>;
    /** Validates the key against the API before storing it. */
    setApiKey(key: string): Promise<Result>;
    clearApiKey(): Promise<void>;
  };
  documents: {
    /** Opens the native file picker, then parses the chosen files. */
    pickAndUpload(): Promise<UploadResult>;
    uploadPaths(paths: string[]): Promise<UploadResult>;
    remove(id: string): Promise<void>;
    /** Resolves the on-disk path of a File from a drag-and-drop event. */
    pathForFile(file: File): string;
  };
  chat: {
    /** Starts a streamed reply; progress arrives through onEvent. */
    send(request: ChatRequest): Promise<void>;
    cancel(requestId: string): void;
    onEvent(listener: (event: ChatEvent) => void): () => void;
  };
}
