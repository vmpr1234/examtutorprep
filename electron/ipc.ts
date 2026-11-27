import { app, BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent, type WebContents } from "electron";
import { readdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { z } from "zod";
import { IPC, type ChatEvent, type Outcome, type Result, type UploadResult } from "../src/lib/ipc";
import { SUPPORTED_EXTENSIONS } from "../src/lib/documents";
import { examQuestionSchema, markResultSchema } from "../src/lib/schemas";
import {
  categoriseDocuments,
  chat,
  differentiateMaterial,
  generateMaterial,
  markStudentWork,
  classifyDocuments,
  clientForKey,
  deriveContext,
  extractQuestions,
  friendlyError,
  giveHint,
  isAbort,
  markAnswer,
  summariseResults,
} from "./ai";
import { MODEL } from "./ai/config";
import { addAnswerImage, getAnswerImages, releaseAnswerImages } from "./attachments";
import { DocumentError, parseDocument } from "./documents/parse";
import { documentStore } from "./documents/instance";
import { normaliseImage } from "./images";
import { clearApiKey, loadApiKey, saveApiKey } from "./keyStore";

// Everything crossing the bridge is validated: the renderer is untrusted.
const apiKeySchema = z.string().trim().min(1).max(500);
const pathsSchema = z.array(z.string().min(1).max(4096)).max(50);
const idSchema = z.string().min(1).max(100);
const idsSchema = z.array(idSchema).max(100);
const sectionSchema = z.enum(["exam", "lesson"]);
const chatRequestSchema = z.object({
  requestId: idSchema,
  docIds: idsSchema,
  turns: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(200_000) }))
    .min(1)
    .max(500),
  currentQuestionId: z.string().max(200).optional(),
  section: sectionSchema,
  focus: z.string().max(5_000),
  context: z.string().max(5_000),
});
const markRequestSchema = z.object({
  question: examQuestionSchema,
  answer: z.string().max(50_000),
  attachmentIds: idsSchema,
  contextDocIds: idsSchema,
});
const hintRequestSchema = z.object({
  question: examQuestionSchema,
  draft: z.string().max(50_000),
  previousHints: z.array(z.string().max(5_000)).max(20),
  contextDocIds: idsSchema,
});
const summariseRequestSchema = z.object({
  questions: z.array(examQuestionSchema).max(500),
  results: z.record(z.string(), markResultSchema),
  notesDocIds: idsSchema,
});
const materialInputSchema = z.object({
  title: z.string().max(300),
  instructions: z.string().max(3_000),
  questions: z
    .array(z.object({ text: z.string().max(5_000), marks: z.number().min(0).max(100), answer: z.string().max(5_000), working: z.string().max(5_000) }))
    .max(60),
});
const studentContextSchema = z.string().max(8_000);
const materialRequestSchema = z.object({
  kind: z.enum(["worksheet", "quiz"]),
  topic: z.string().trim().min(1).max(300),
  count: z.number().int().min(1).max(40),
  level: z.enum(["support", "standard", "stretch"]),
  notes: z.string().max(2_000),
  docIds: idsSchema,
  studentContext: studentContextSchema,
});
const differentiateRequestSchema = z.object({
  material: materialInputSchema,
  docIds: idsSchema,
  studentContext: studentContextSchema,
});
const markWorkRequestSchema = z.object({
  workDocId: idSchema,
  guideDocId: idSchema.optional(),
  subject: z.string().max(200),
  studentContext: studentContextSchema,
});
const saveMarkdownSchema = z.tuple([z.string().max(200), z.string().max(5_000_000)]);

const activeChats = new Map<string, AbortController>();

/** Runs a handler, turning any failure into a message that's safe to show. */
async function outcome<T>(run: () => Promise<T>): Promise<Outcome<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return { ok: false, error: error instanceof DocumentError ? error.message : friendlyError(error) };
  }
}

function parentWindow(event: IpcMainInvokeEvent) {
  return BrowserWindow.fromWebContents(event.sender) ?? undefined;
}

export function registerIpcHandlers(): void {
  ipcMain.handle(IPC.hasApiKey, async () => Boolean(await loadApiKey()));

  ipcMain.handle(IPC.setApiKey, async (_e, raw: unknown): Promise<Result> => {
    const parsed = apiKeySchema.safeParse(raw);
    if (!parsed.success) return { ok: false, error: "Enter an API key." };
    try {
      // A cheap authenticated call that also confirms access to the model.
      await clientForKey(parsed.data).models.retrieve(MODEL);
    } catch (error) {
      return { ok: false, error: friendlyError(error) };
    }
    await saveApiKey(parsed.data);
    return { ok: true };
  });

  ipcMain.handle(IPC.clearApiKey, () => clearApiKey());

  ipcMain.handle(IPC.pickAndUpload, async (event): Promise<UploadResult> => {
    const { canceled, filePaths } = await showOpenDialog(event, {
      title: "Upload documents",
      properties: ["openFile", "multiSelections"],
      filters: [{ name: "Documents", extensions: SUPPORTED_EXTENSIONS.map((ext) => ext.slice(1)) }],
    });
    if (canceled) return { added: [], rejected: [] };
    return ingest(filePaths);
  });

  ipcMain.handle(IPC.uploadPaths, (_e, raw: unknown) => ingest(pathsSchema.parse(raw)));

  ipcMain.handle(IPC.listDocuments, () => documentStore.list());

  ipcMain.handle(IPC.clearDocuments, () => documentStore.clearAll());

  ipcMain.handle(IPC.removeDocument, (_e, raw: unknown) => {
    documentStore.remove(idSchema.parse(raw));
  });

  ipcMain.handle(IPC.categorise, (_e, rawIds: unknown, rawFolders: unknown, rawSection: unknown) =>
    outcome(() =>
      categoriseDocuments(
        documentStore.get(idsSchema.parse(rawIds)),
        z.array(z.string().max(100)).max(200).parse(rawFolders),
        sectionSchema.parse(rawSection),
      ),
    ),
  );

  ipcMain.handle(IPC.generateMaterial, (_e, raw: unknown) =>
    outcome(() => {
      const request = materialRequestSchema.parse(raw);
      return generateMaterial(request, documentStore.get(request.docIds));
    }),
  );

  ipcMain.handle(IPC.differentiate, (_e, raw: unknown) =>
    outcome(() => {
      const request = differentiateRequestSchema.parse(raw);
      return differentiateMaterial(request, documentStore.get(request.docIds));
    }),
  );

  ipcMain.handle(IPC.markWork, (_e, raw: unknown) =>
    outcome(() => {
      const request = markWorkRequestSchema.parse(raw);
      const [work] = documentStore.get([request.workDocId]);
      if (!work) throw new DocumentError("That file is no longer uploaded.");
      const [guide] = request.guideDocId ? documentStore.get([request.guideDocId]) : [];
      return markStudentWork(request, work, guide);
    }),
  );

  // Development only: the sample files in testdata/tutor-prep, so the new features can be tried quickly.
  ipcMain.handle(IPC.testPackPaths, async (): Promise<string[]> => {
    if (app.isPackaged) return [];
    const dir = join(app.getAppPath(), "testdata", "tutor-prep");
    try {
      const names = (await readdir(dir)).filter((n) => /^\d\d_/.test(n) && SUPPORTED_EXTENSIONS.some((ext) => n.toLowerCase().endsWith(ext)));
      return names.sort().map((n) => join(dir, n));
    } catch {
      return [];
    }
  });

  ipcMain.handle(IPC.chatSend, async (event, raw: unknown) => {
    const request = chatRequestSchema.parse(raw);
    const send = (payload: ChatEvent) => sendIfAlive(event.sender, payload);
    const controller = new AbortController();
    activeChats.set(request.requestId, controller);
    try {
      await chat(
        request.turns,
        documentStore.get(request.docIds),
        (text) => send({ requestId: request.requestId, kind: "delta", text }),
        controller.signal,
        request.currentQuestionId,
        { section: request.section, focus: request.focus, context: request.context },
      );
      send({ requestId: request.requestId, kind: "done" });
    } catch (error) {
      if (isAbort(error)) {
        send({ requestId: request.requestId, kind: "done" });
      } else {
        send({ requestId: request.requestId, kind: "error", message: friendlyError(error) });
      }
    } finally {
      activeChats.delete(request.requestId);
    }
  });

  ipcMain.on(IPC.chatCancel, (_e, raw: unknown) => {
    const id = idSchema.safeParse(raw);
    if (id.success) activeChats.get(id.data)?.abort();
  });

  ipcMain.handle(IPC.classify, (_e, raw: unknown) =>
    outcome(() => classifyDocuments(documentStore.get(idsSchema.parse(raw)))),
  );

  ipcMain.handle(IPC.extract, (_e, rawExams: unknown, rawGuides: unknown) =>
    outcome(() => {
      const examIds = idsSchema.parse(rawExams);
      // documentStore.get returns upload order; the papers must follow the student's chosen order.
      const exams = examIds.flatMap((id) => documentStore.get([id]));
      if (exams.length === 0) throw new DocumentError("The exam paper is no longer uploaded.");
      return extractQuestions(exams, documentStore.get(idsSchema.parse(rawGuides)));
    }),
  );

  ipcMain.handle(IPC.mark, (_e, raw: unknown) =>
    outcome(() => {
      const request = markRequestSchema.parse(raw);
      return markAnswer(
        request.question,
        request.answer,
        getAnswerImages(request.attachmentIds),
        documentStore.get(request.contextDocIds),
      );
    }),
  );

  ipcMain.handle(IPC.hint, (_e, raw: unknown) =>
    outcome(() => {
      const request = hintRequestSchema.parse(raw);
      return giveHint(request.question, request.draft, request.previousHints, documentStore.get(request.contextDocIds));
    }),
  );

  ipcMain.handle(IPC.summarise, (_e, raw: unknown) =>
    outcome(() => {
      const request = summariseRequestSchema.parse(raw);
      return summariseResults(request.questions, request.results, documentStore.get(request.notesDocIds));
    }),
  );

  ipcMain.handle(IPC.deriveContext, (_e, rawIds: unknown, rawSection: unknown, rawExisting: unknown) =>
    outcome(() =>
      deriveContext(
        documentStore.get(idsSchema.parse(rawIds)),
        sectionSchema.parse(rawSection),
        z.string().max(5_000).parse(rawExisting),
      ),
    ),
  );

  ipcMain.handle(IPC.pickAnswerImages, (event) =>
    outcome(async () => {
      const { canceled, filePaths } = await showOpenDialog(event, {
        title: "Attach a photo of your working",
        properties: ["openFile", "multiSelections"],
        filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg"] }],
      });
      if (canceled) return [];
      return Promise.all(filePaths.slice(0, 10).map(addAnswerImage));
    }),
  );

  ipcMain.on(IPC.releaseAnswerImages, (_e, raw: unknown) => {
    const ids = idsSchema.safeParse(raw);
    if (ids.success) releaseAnswerImages(ids.data);
  });

  ipcMain.handle(IPC.saveMarkdown, (event, ...raw: unknown[]) =>
    outcome(async () => {
      const [defaultName, content] = saveMarkdownSchema.parse(raw);
      const options: Electron.SaveDialogOptions = {
        title: "Export results",
        defaultPath: defaultName.replace(/[\\/:*?"<>|]/g, "-"),
        filters: [{ name: "Markdown", extensions: ["md"] }],
      };
      const window = parentWindow(event);
      const { canceled, filePath } = window
        ? await dialog.showSaveDialog(window, options)
        : await dialog.showSaveDialog(options);
      if (canceled || !filePath) return false;
      await writeFile(filePath, content, "utf8");
      return true;
    }),
  );
}

function showOpenDialog(event: IpcMainInvokeEvent, options: Electron.OpenDialogOptions) {
  const window = parentWindow(event);
  return window ? dialog.showOpenDialog(window, options) : dialog.showOpenDialog(options);
}

async function ingest(paths: string[]): Promise<UploadResult> {
  const result: UploadResult = { added: [], rejected: [] };
  for (const path of paths) {
    try {
      const doc = await parseDocument(path);
      if (doc.content.kind === "image") doc.content = { kind: "image", ...normaliseImage(doc.content) };
      documentStore.add(doc);
      result.added.push(doc.meta);
    } catch (error) {
      const reason = error instanceof DocumentError ? error.message : "This file couldn't be opened.";
      result.rejected.push({ name: basename(path), reason });
    }
  }
  return result;
}

function sendIfAlive(contents: WebContents, payload: ChatEvent): void {
  if (!contents.isDestroyed()) contents.send(IPC.chatEvent, payload);
}
