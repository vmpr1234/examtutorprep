// The typed bridge between renderer and main. The preload script implements
// ExamPrepApi and exposes it as `window.api`; main registers a handler for
// each channel.

import type { MarkOutput } from "./schemas";
import type { ChatTurn, DocRole, ExamQuestion, ExamSummary, MarkResult, UploadedDoc } from "./types";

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
  classify: "marking:classify",
  extract: "marking:extract",
  mark: "marking:mark",
  hint: "marking:hint",
  summarise: "marking:summarise",
  pickAnswerImages: "marking:pickAnswerImages",
  releaseAnswerImages: "marking:releaseAnswerImages",
  saveMarkdown: "files:saveMarkdown",
} as const;

export type Result = { ok: true } | { ok: false; error: string };

/** A call that returns a value or a message safe to show the student. */
export type Outcome<T> = { ok: true; value: T } | { ok: false; error: string };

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
  /** Set while a Marking Mode question is open, so side questions don't give it away. */
  currentQuestionId?: string;
}

/** An image of handwritten working attached to an answer. */
export interface AnswerAttachment {
  id: string;
  name: string;
  /** Small data URL for the thumbnail. */
  previewUrl: string;
}

export interface MarkRequest {
  question: ExamQuestion;
  answer: string;
  attachmentIds: string[];
  /** Exam paper and marking guides, for context. */
  contextDocIds: string[];
}

export interface HintRequest {
  question: ExamQuestion;
  draft: string;
  previousHints: string[];
  contextDocIds: string[];
}

export interface SummariseRequest {
  questions: ExamQuestion[];
  results: Record<string, MarkResult>;
  notesDocIds: string[];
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
  marking: {
    classify(docIds: string[]): Promise<Outcome<{ docId: string; role: DocRole }[]>>;
    /** Exam papers are read in the order given. */
    extract(examIds: string[], guideIds: string[]): Promise<Outcome<ExamQuestion[]>>;
    mark(request: MarkRequest): Promise<Outcome<MarkOutput>>;
    hint(request: HintRequest): Promise<Outcome<string>>;
    summarise(request: SummariseRequest): Promise<Outcome<ExamSummary>>;
    /** Opens the native picker for photos of working. Cancelling returns an empty list. */
    pickAnswerImages(): Promise<Outcome<AnswerAttachment[]>>;
    releaseAnswerImages(ids: string[]): void;
  };
  files: {
    /** Shows a save dialog. Resolves false if the student cancels. */
    saveMarkdown(defaultName: string, content: string): Promise<Outcome<boolean>>;
  };
}
