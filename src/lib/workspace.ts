import type { DocType, Section } from "./types";

/**
 * A workspace is where a conversation, its documents, notes and plans live: Exam Prep,
 * Tutor Prep in general, or one student in Tutor Prep. Keeping them apart by key is what
 * stops one student's information reaching another's.
 */
export function workspaceKey(section: Section, studentId?: string): string {
  return section === "lesson" && studentId ? `lesson:${studentId}` : section;
}

/** What a document's folder is guessed to be when the AI isn't available. */
export function folderFromName(name: string, type: DocType): string {
  // File names use _ and - as spaces, but a word boundary treats _ as part of a word, so swap them first.
  const n = name.toLowerCase().replace(/[_\-.]+/g, " ");
  if (/mark\s*scheme|marking|answer|solution|memo|\bms\b/.test(n)) return "Mark schemes";
  if (/homework|\bhw\b/.test(n)) return "Homework";
  if (/notes?\b|summary|revision|chapter|textbook|slides|lecture/.test(n)) return "Notes";
  if (/paper|exam|test|quiz|worksheet|questions?/.test(n)) return "Papers";
  return type === "image" ? "Photos" : "Other";
}

/**
 * Whether a document is visible in a workspace. Exam Prep sees every file marked for it. Tutor Prep sees a file only
 * in the workspace of the student it belongs to, or in the general one if it has no student.
 */
export function isVisible(doc: { sections: Section[]; studentId?: string }, section: Section, studentId?: string): boolean {
  if (!doc.sections.includes(section)) return false;
  return section === "exam" || doc.studentId === (studentId || undefined);
}
