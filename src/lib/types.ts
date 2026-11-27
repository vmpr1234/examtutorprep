// Core data types shared by the main process and the renderer.

import type { MarkResult } from "./schemas";

export type { ExamQuestion, MarkResult } from "./schemas";
export type Verdict = MarkResult["verdict"];

/** The two parts of the app, each with its own documents and conversation. */
export type Section = "exam" | "lesson";

export type DocRole = "exam" | "guide" | "notes";

export type DocType = "pdf" | "docx" | "txt" | "md" | "image";

export interface UploadedDoc {
  id: string;
  name: string;
  type: DocType;
  role?: DocRole;
  pages?: number;
}

/** What the AI makes of a freshly uploaded document. */
export interface DocInsight {
  docId: string;
  /** 2-4 sentences on what the document is. */
  summary: string;
  /** Where in the app it is most useful. */
  usage: string;
  /** Sections the AI thinks it suits. Advisory only: the user decides. */
  sections: Section[];
  /** A short folder name, e.g. "Past papers". */
  folder: string;
}

export interface ExamSummary {
  totalMarks: number;
  marksAwarded: number;
  percentage: number;
  overview: string;
  topicsToRevise: { topic: string; marksLost: number; suggestion: string }[];
}

/** A single conversation turn as sent to the main process. */
export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}
