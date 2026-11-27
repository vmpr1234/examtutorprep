// Zod schemas for structured model output. These define the JSON the model
// must return; code then turns them into the app's own types (see
// marking.ts), doing all arithmetic itself rather than trusting the model's.

import { z } from "zod";

export const docRoleSchema = z.enum(["exam", "guide", "notes"]);

export const classifyOutputSchema = z.object({
  documents: z.array(
    z.object({
      number: z.number().int().describe("The document's number, as given in the prompt"),
      role: docRoleSchema,
    }),
  ),
});

export const categoriseOutputSchema = z.object({
  documents: z.array(
    z.object({
      number: z.number().int().describe("The document's number, as given in the prompt"),
      summary: z.string().describe("2 to 4 sentences on what the document is and contains"),
      usage: z.string().describe("One sentence on where in the app it is most useful and for what"),
      sections: z.array(z.enum(["exam", "lesson"])),
      folder: z.string().describe("A short folder name of 1 to 3 words"),
    }),
  ),
});

export const extractOutputSchema = z.object({
  questions: z.array(
    z.object({
      id: z.string().describe('Question number as printed, e.g. "3b" or "4a(ii)"'),
      text: z.string(),
      marks: z.number(),
      marksEstimated: z.boolean(),
      topic: z.string(),
      criteria: z.array(z.object({ description: z.string(), marks: z.number() })),
      modelSolution: z.string(),
    }),
  ),
});
export type ExtractOutput = z.infer<typeof extractOutputSchema>;

export const markOutputSchema = z.object({
  criteria: z.array(
    z.object({
      number: z.number().int().describe("The criterion's number, as given in the prompt"),
      marksAwarded: z.number(),
    }),
  ),
  whatWentWell: z.string(),
  whatWentWrong: z.string(),
});
export type MarkOutput = z.infer<typeof markOutputSchema>;

export const contextOutputSchema = z.object({
  facts: z.array(z.string()),
});

// Tutor Prep: materials and marking a student's work.

export const materialSchema = z.object({
  title: z.string(),
  instructions: z.string().describe("Short instructions for the student"),
  questions: z.array(
    z.object({
      text: z.string(),
      marks: z.number(),
      answer: z.string().describe("The correct answer, briefly"),
      working: z.string().describe("Worked solution or marking notes, briefly"),
    }),
  ),
});
export type Material = z.infer<typeof materialSchema>;

export const differentiateOutputSchema = z.object({ support: materialSchema, stretch: materialSchema });

export const markWorkOutputSchema = z.object({
  overview: z.string().describe("2 to 3 sentences on how the work went, addressed to the tutor"),
  items: z.array(
    z.object({
      label: z.string().describe('The question or section, e.g. "Q4" or "Body paragraph 2"'),
      studentAnswer: z.string().describe("What the student wrote, briefly"),
      marksAwarded: z.number(),
      marksAvailable: z.number(),
      feedback: z.string().describe("Specific feedback the tutor can pass on, addressed to the student"),
    }),
  ),
  strengths: z.string(),
  nextSteps: z.string().describe("What to work on next, addressed to the tutor"),
});
export type MarkWorkOutput = z.infer<typeof markWorkOutputSchema>;

export const summaryOutputSchema = z.object({
  overview: z.string(),
  suggestions: z.array(z.object({ topic: z.string(), suggestion: z.string() })),
});

// App types crossing the IPC bridge, validated in main.

export const examQuestionSchema = z.object({
  uid: z.string().max(200),
  id: z.string().max(200),
  sourceDocId: z.string().max(100),
  text: z.string().max(50_000),
  marks: z.number(),
  marksEstimated: z.boolean(),
  topic: z.string().max(500),
  criteria: z.array(z.object({ description: z.string().max(5_000), marks: z.number() })).max(100),
  modelSolution: z.string().max(50_000),
});
/** `uid` is unique within a session, even when two papers both have a "3b". */
export type ExamQuestion = z.infer<typeof examQuestionSchema>;

export const markResultSchema = z.object({
  questionId: z.string().max(200),
  verdict: z.enum(["correct", "partial", "incorrect", "skipped"]),
  marksAwarded: z.number(),
  criteria: z
    .array(z.object({ description: z.string().max(5_000), met: z.boolean(), marks: z.number(), available: z.number() }))
    .max(100),
  whatWentWell: z.string().max(10_000),
  whatWentWrong: z.string().max(10_000),
  attempts: z.number().int(),
  hintUsed: z.boolean(),
});
/** Per criterion, `marks` is the marks awarded out of `available`. */
export type MarkResult = z.infer<typeof markResultSchema>;
