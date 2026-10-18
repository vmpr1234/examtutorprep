// Core data types shared by the main process and the renderer.

export type DocRole = "exam" | "guide" | "notes";

export type DocType = "pdf" | "docx" | "txt" | "md" | "image";

export interface UploadedDoc {
  id: string;
  name: string;
  type: DocType;
  role?: DocRole;
  pages?: number;
}

export interface ExamQuestion {
  id: string; // e.g. "3b"
  sourceDocId: string;
  text: string;
  marks: number;
  marksEstimated: boolean;
  topic: string;
  criteria: { description: string; marks: number }[];
  modelSolution: string;
}

export interface MarkResult {
  questionId: string;
  verdict: "correct" | "partial" | "incorrect" | "skipped";
  marksAwarded: number;
  criteria: { description: string; met: boolean; marks: number }[];
  whatWentWell: string;
  whatWentWrong: string;
  attempts: number;
  hintUsed: boolean;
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
