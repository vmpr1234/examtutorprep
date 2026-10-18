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
export type ClassifyOutput = z.infer<typeof classifyOutputSchema>;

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

export const summaryOutputSchema = z.object({
  overview: z.string(),
  suggestions: z.array(z.object({ topic: z.string(), suggestion: z.string() })),
});
export type SummaryOutput = z.infer<typeof summaryOutputSchema>;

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
