import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { UploadResult } from "../lib/ipc";
import type { DocInsight, DocRole, Section, UploadedDoc } from "../lib/types";
import { folderFromName, isVisible, workspaceKey } from "../lib/workspace";
import { useFolders } from "./folders";
import { useProfile } from "./profile";
import { useSection } from "./section";
import { useSettings } from "./settings";
import { useStudents } from "./students";
import { useToasts } from "./toasts";
import { useUploadPrefs } from "./uploadPrefs";

/**
 * A file is uploaded once and can be used in several places. `sections` says which parts of the app
 * can see it; `studentId` ties a Tutor Prep file to one student so it never reaches another's workspace.
 */
export type Doc = UploadedDoc & {
  sections: Section[];
  studentId?: string;
  /** Folders (labels). Each folder belongs to one workspace. */
  folderIds: string[];
  summary?: string;
  usage?: string;
  /** What the AI suggested. The user decides. */
  suggestedSections?: Section[];
  /** The AI is still reading it. */
  analysing?: boolean;
};

/** The documents a workspace can see. A student's workspace sees only that student's files. */
export function docsFor(docs: Doc[], section: Section, studentId?: string): Doc[] {
  return docs.filter((d) => isVisible(d, section, studentId));
}

/** The workspaces a document appears in. */
export const placesOf = (doc: Doc): string[] => doc.sections.map((s) => workspaceKey(s, doc.studentId));

interface DocumentsState {
  docs: Doc[];
  uploading: number;
  /** Documents shown in the "where does this go?" window. Empty means closed. */
  dialogIds: string[];
  /** Each upload resolves with the ids of the files that were added. */
  pickAndUpload(section: Section): Promise<string[]>;
  uploadFiles(files: File[], section: Section): Promise<string[]>;
  /** `ai: false` skips the AI reading and sorting, so the files are added as they are. */
  uploadPaths(paths: string[], section: Section, options?: { ai?: boolean }): Promise<string[]>;
  /** Matches the saved metadata with the files saved on this computer. Run once at startup. */
  hydrate(): Promise<void>;
  /** Deletes every uploaded file from this computer. */
  deleteAll(): Promise<void>;
  /** Takes a file out of one section; if that was its only one, deletes it. */
  removeFrom(id: string, section: Section): Promise<void>;
  dropStudent(studentId: string): Promise<void>;
  update(id: string, patch: Partial<Doc>): void;
  /** Keeps only folders that belong to a place the document is in. */
  tidyFolders(id: string): void;
  removeFolderEverywhere(folderId: string): void;
  openDialog(ids: string[]): void;
  closeDialog(): void;
  /** Roles are remembered for the session once guessed or chosen. */
  setRoles(roles: { docId: string; role: DocRole }[]): void;
}

export const useDocuments = create<DocumentsState>()(
  persist(
    (set, get) => {
  const patch = (id: string, change: Partial<Doc>) =>
    set({ docs: get().docs.map((d) => (d.id === id ? { ...d, ...change } : d)) });

  /** Summaries and folders from the AI, or a guess from the file name when it can't be reached. */
  async function categorise(added: Doc[], section: Section, key: string) {
    const folders = useFolders.getState();
    const fileInto = (name: string) => {
      const id = folders.ensure(name, key);
      return id ? [id] : [];
    };

    let insights: DocInsight[] = [];
    if (useSettings.getState().hasApiKey) {
      const known = useFolders.getState().folders.filter((f) => f.scope === key).map((f) => f.name);
      const outcome = await window.api.documents.categorise(added.map((d) => d.id), known, section);
      if (outcome.ok) insights = outcome.value;
      else useToasts.getState().push(`Couldn't read your files to sort them: ${outcome.error}`, "info");
    }
    for (const doc of added) {
      const insight = insights.find((i) => i.docId === doc.id);
      // The file may have been deleted while the AI was reading it.
      if (!get().docs.some((d) => d.id === doc.id)) continue;
      patch(doc.id, {
        analysing: false,
        summary: insight?.summary,
        usage: insight?.usage,
        suggestedSections: insight?.sections.filter((s) => !doc.sections.includes(s)),
        folderIds: fileInto(insight?.folder || folderFromName(doc.name, doc.type)),
      });
    }
  }

  async function run(section: Section, count: number, upload: () => Promise<UploadResult>, ai = true): Promise<string[]> {
    const studentId = section === "lesson" ? useStudents.getState().activeId : undefined;
    const key = workspaceKey(section, studentId);
    set({ uploading: get().uploading + count });
    try {
      const { added, rejected } = await upload();
      for (const r of rejected) useToasts.getState().push(`${r.name}: ${r.reason}`);
      const fresh: Doc[] = added.map((d) => ({
        ...d,
        sections: [section],
        studentId,
        folderIds: [],
        analysing: ai,
      }));
      set({ docs: [...get().docs, ...fresh] });
      if (ai) {
        void useProfile.getState().learnFrom(section, key, added);
        if (fresh.length > 0) {
          if (useUploadPrefs.getState().askAfterUpload) set({ dialogIds: fresh.map((d) => d.id) });
          void categorise(fresh, section, key).catch(() => {
            for (const d of fresh) patch(d.id, { analysing: false });
          });
        }
      }
      return fresh.map((d) => d.id);
    } catch {
      useToasts.getState().push("Upload failed. Try again.");
      return [];
    } finally {
      set({ uploading: get().uploading - count });
    }
  }

  return {
    docs: [],
    uploading: 0,
    dialogIds: [],
    // The picker's file count isn't known up front; show one placeholder.
    pickAndUpload: (section) => run(section, 1, () => window.api.documents.pickAndUpload()),
    async uploadFiles(files, section) {
      const paths = files.map((f) => window.api.documents.pathForFile(f)).filter(Boolean);
      if (paths.length === 0) return [];
      return run(section, paths.length, () => window.api.documents.uploadPaths(paths));
    },
    uploadPaths: (paths, section, options) =>
      paths.length ? run(section, paths.length, () => window.api.documents.uploadPaths(paths), options?.ai ?? true) : Promise.resolve([]),
    async hydrate() {
      const saved = await window.api.documents.list();
      const onDisk = new Set(saved.map((d) => d.id));
      const known = new Set(get().docs.map((d) => d.id));
      // Files whose details were lost come back unsorted in Tutor Prep, so nothing the user uploaded disappears.
      const strays: Doc[] = saved
        .filter((d) => !known.has(d.id))
        .map((d) => ({ ...d, sections: ["lesson"] as Section[], folderIds: [] }));
      set({ docs: [...get().docs.filter((d) => onDisk.has(d.id)).map((d) => ({ ...d, analysing: false })), ...strays] });
    },
    async deleteAll() {
      await window.api.documents.clearAll();
      set({ docs: [], dialogIds: [] });
    },
    async removeFrom(id, section) {
      const doc = get().docs.find((d) => d.id === id);
      if (!doc) return;
      if (doc.sections.length > 1 && doc.sections.includes(section)) {
        patch(id, { sections: doc.sections.filter((s) => s !== section), studentId: section === "lesson" ? undefined : doc.studentId });
        get().tidyFolders(id);
        return;
      }
      await window.api.documents.remove(id);
      set({ docs: get().docs.filter((d) => d.id !== id), dialogIds: get().dialogIds.filter((x) => x !== id) });
    },
    async dropStudent(studentId) {
      for (const doc of get().docs.filter((d) => d.studentId === studentId)) await get().removeFrom(doc.id, "lesson");
    },
    update: patch,
    tidyFolders(id) {
      const doc = get().docs.find((d) => d.id === id);
      if (!doc) return;
      const places = new Set(placesOf(doc));
      const valid = new Set(
        useFolders
          .getState()
          .folders.filter((f) => places.has(f.scope))
          .map((f) => f.id),
      );
      patch(id, { folderIds: doc.folderIds.filter((f) => valid.has(f)) });
    },
    removeFolderEverywhere(folderId) {
      set({ docs: get().docs.map((d) => ({ ...d, folderIds: d.folderIds.filter((f) => f !== folderId) })) });
      useFolders.getState().remove(folderId);
    },
    openDialog: (ids) => set({ dialogIds: ids }),
    closeDialog: () => set({ dialogIds: [] }),
    setRoles(roles) {
      const byId = new Map(roles.map((r) => [r.docId, r.role]));
      set({ docs: get().docs.map((d) => (byId.has(d.id) ? { ...d, role: byId.get(d.id) } : d)) });
    },
  };
    },
    {
      name: "documents",
      // Only the details are kept here. The files themselves are saved by the main process.
      partialize: (s) => ({ docs: s.docs.map(({ analysing: _analysing, ...doc }) => doc) }) as unknown as DocumentsState,
    },
  ),
);

/** The documents of the workspace that's showing. */
export function useSectionDocs(): Doc[] {
  const docs = useDocuments((s) => s.docs);
  const section = useSection((s) => s.section);
  const studentId = useStudents((s) => s.activeId);
  return useMemo(() => docsFor(docs, section, studentId), [docs, section, studentId]);
}
