import type { Section } from "./types";

export const SECTION_IDS: Section[] = ["exam", "lesson"];

interface SectionConfig {
  /** Tab label. */
  label: string;
  title(name: string): string;
  subtitle(hasDocuments: boolean): string;
  suggestions: string[];
  placeholder: string;
  /** Shown in the sidebar while no documents are uploaded. */
  emptyDocuments: string;
  /** What the AI is told its purpose is, until the user edits it. The "extras" are small, optional and removable. */
  defaultFocus: string;
}

export const SECTIONS: Record<Section, SectionConfig> = {
  exam: {
    label: "Exam Prep",
    title: () => "What are we revising today?",
    subtitle: (hasDocuments) =>
      hasDocuments
        ? "Ask anything about your documents, or try one of these:"
        : "Upload your past papers or notes, then ask anything about them.",
    suggestions: [
      "Give me 5 practice questions on chapter 3.",
      "Explain question 4b.",
      "Quiz me on the topics in these notes.",
    ],
    placeholder: "Ask about your documents…",
    emptyDocuments: "Upload past papers, practice exams or notes. You can also drag files onto the window.",
    defaultFocus: `You are a supportive exam tutor helping me prepare for my exams. Base your questions and explanations on my uploaded documents, and say so when something isn't covered by them.

Focus on: exam technique, the topics where marks are most often lost, and clear worked explanations.

Suggested extras (delete any you don't want):
- Point out common examiner traps and misconceptions.
- Keep explanations short, then check my understanding with a quick question.`,
  },
  lesson: {
    label: "Tutor Prep",
    title: (name) => `What are we helping with today${name ? `, ${name}` : ""}?`,
    subtitle: (hasDocuments) =>
      hasDocuments
        ? "Ask anything about your students' work, or try one of these:"
        : "Upload student's papers, homework, past worksheets and ask anything.",
    suggestions: [
      "Summarise my notes from the last lesson.",
      "What should I add to my next lesson plan?",
      "What should I focus on with this student?",
    ],
    placeholder: "Ask about your lessons, notes or students' work…",
    emptyDocuments: "Upload students' papers, homework, worksheets or lesson notes. You can also drag files onto the window.",
    defaultFocus: `You are an assistant helping me, a tutor, prepare for my next lesson. Summarise lessons and notes, keep track of what each student has covered, and suggest what to add to my lesson plans and what to focus on. Base everything on my uploaded documents, and say so when something isn't covered by them.

Focus on: gaps and recurring mistakes in my students' work, and practical next steps for the lesson.

Suggested extras (delete any you don't want):
- Suggest a short retrieval-practice starter based on the last lesson.
- Offer one stretch task and one support task for each topic.`,
  },
};
