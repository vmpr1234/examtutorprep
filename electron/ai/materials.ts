import {
  differentiateOutputSchema,
  markWorkOutputSchema,
  materialSchema,
  type MarkWorkOutput,
  type Material,
} from "../../src/lib/schemas";
import type { DifferentiateRequest, MarkWorkRequest, MaterialRequest } from "../../src/lib/ipc";
import { cleanMaterial } from "../../src/lib/tutor";
import type { ParsedDoc } from "../documents/parse";
import { userMessageWithDocs } from "./content";
import { UserFacingError } from "./errors";
import { DIFFERENTIATE_SYSTEM_PROMPT, MARK_WORK_SYSTEM_PROMPT, MATERIAL_SYSTEM_PROMPT } from "./prompts";
import { structuredCall } from "./structured";

const studentBlock = (context: string) =>
  context.trim() ? `About the student (use only this):\n${context.trim()}\n\n` : "";

export async function generateMaterial(request: MaterialRequest, docs: ParsedDoc[]): Promise<Material> {
  const kind = request.kind === "quiz" ? "quiz" : "worksheet";
  const output = await structuredCall(materialSchema, {
    task: "material",
    system: MATERIAL_SYSTEM_PROMPT,
    messages: [
      userMessageWithDocs(
        docs,
        `${studentBlock(request.studentContext)}Write a ${kind} with exactly ${request.count} questions.\nTopic: ${request.topic}\nLevel: ${request.level}\n${request.notes.trim() ? `Extra wishes: ${request.notes.trim()}\n` : ""}`,
      ),
    ],
  });
  const material = cleanMaterial(output);
  if (material.questions.length === 0) throw new UserFacingError("No questions came back. Try again.");
  return material;
}

export async function differentiateMaterial(
  request: DifferentiateRequest,
  docs: ParsedDoc[],
): Promise<{ support: Material; stretch: Material }> {
  const output = await structuredCall(differentiateOutputSchema, {
    task: "differentiate",
    system: DIFFERENTIATE_SYSTEM_PROMPT,
    messages: [
      userMessageWithDocs(
        docs,
        `${studentBlock(request.studentContext)}The material to adapt (JSON):\n${JSON.stringify(request.material)}\n\nWrite the support and stretch versions.`,
      ),
    ],
  });
  const support = cleanMaterial(output.support);
  const stretch = cleanMaterial(output.stretch);
  if (support.questions.length === 0 || stretch.questions.length === 0) {
    throw new UserFacingError("The versions came back empty. Try again.");
  }
  return { support, stretch };
}

export async function markStudentWork(
  request: MarkWorkRequest,
  work: ParsedDoc,
  guide: ParsedDoc | undefined,
): Promise<MarkWorkOutput> {
  const docs = guide ? [work, guide] : [work];
  const guideNote = guide ? `The marking guide / task sheet is "${guide.meta.name}".` : "No marking guide is attached.";
  const output = await structuredCall(markWorkOutputSchema, {
    task: "markWork",
    system: MARK_WORK_SYSTEM_PROMPT,
    messages: [
      userMessageWithDocs(
        docs,
        `${studentBlock(request.studentContext)}Subject: ${request.subject.trim() || "not given"}\nThe student's work is "${work.meta.name}". ${guideNote}\n\nMark it.`,
      ),
    ],
  });
  if (output.items.length === 0) throw new UserFacingError(`Nothing to mark was found in "${work.meta.name}".`);
  return output;
}
