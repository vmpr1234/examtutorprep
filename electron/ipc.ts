import { BrowserWindow, dialog, ipcMain, type WebContents } from "electron";
import { basename } from "node:path";
import { z } from "zod";
import { IPC, type ChatEvent, type Result, type UploadResult } from "../src/lib/ipc";
import { SUPPORTED_EXTENSIONS } from "../src/lib/documents";
import { chat, clientForKey, friendlyError, isAbort } from "./ai";
import { MODEL } from "./ai/config";
import { DocumentError, parseDocument } from "./documents/parse";
import { documentStore } from "./documents/store";
import { clearApiKey, loadApiKey, saveApiKey } from "./keyStore";

// Everything crossing the bridge is validated: the renderer is untrusted.
const apiKeySchema = z.string().trim().min(1).max(500);
const pathsSchema = z.array(z.string().min(1).max(4096)).max(50);
const idSchema = z.string().min(1).max(100);
const chatRequestSchema = z.object({
  requestId: idSchema,
  docIds: z.array(idSchema).max(100),
  turns: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(200_000) }))
    .min(1)
    .max(500),
});

const activeChats = new Map<string, AbortController>();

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
    const window = BrowserWindow.fromWebContents(event.sender);
    const options: Electron.OpenDialogOptions = {
      title: "Upload documents",
      properties: ["openFile", "multiSelections"],
      filters: [
        { name: "Documents", extensions: SUPPORTED_EXTENSIONS.map((ext) => ext.slice(1)) },
      ],
    };
    const { canceled, filePaths } = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options);
    if (canceled) return { added: [], rejected: [] };
    return ingest(filePaths);
  });

  ipcMain.handle(IPC.uploadPaths, (_e, raw: unknown) => ingest(pathsSchema.parse(raw)));

  ipcMain.handle(IPC.removeDocument, (_e, raw: unknown) => {
    documentStore.remove(idSchema.parse(raw));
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
}

async function ingest(paths: string[]): Promise<UploadResult> {
  const result: UploadResult = { added: [], rejected: [] };
  for (const path of paths) {
    try {
      const doc = await parseDocument(path);
      documentStore.add(doc);
      result.added.push(doc.meta);
    } catch (error) {
      const reason =
        error instanceof DocumentError ? error.message : "This file couldn't be opened.";
      result.rejected.push({ name: basename(path), reason });
    }
  }
  return result;
}

function sendIfAlive(contents: WebContents, payload: ChatEvent): void {
  if (!contents.isDestroyed()) contents.send(IPC.chatEvent, payload);
}
