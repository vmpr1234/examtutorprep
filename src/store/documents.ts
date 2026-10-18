import { create } from "zustand";
import type { UploadResult } from "../lib/ipc";
import type { UploadedDoc } from "../lib/types";
import { useToasts } from "./toasts";

interface DocumentsState {
  docs: UploadedDoc[];
  uploading: number;
  pickAndUpload(): Promise<void>;
  uploadFiles(files: File[]): Promise<void>;
  remove(id: string): Promise<void>;
}

export const useDocuments = create<DocumentsState>((set, get) => {
  async function run(count: number, upload: () => Promise<UploadResult>) {
    set({ uploading: get().uploading + count });
    try {
      const { added, rejected } = await upload();
      set({ docs: [...get().docs, ...added] });
      for (const r of rejected) useToasts.getState().push(`${r.name}: ${r.reason}`);
    } catch {
      useToasts.getState().push("Upload failed. Try again.");
    } finally {
      set({ uploading: get().uploading - count });
    }
  }

  return {
    docs: [],
    uploading: 0,
    // The picker's file count isn't known up front; show one placeholder.
    pickAndUpload: () => run(1, () => window.api.documents.pickAndUpload()),
    async uploadFiles(files) {
      const paths = files.map((f) => window.api.documents.pathForFile(f)).filter(Boolean);
      if (paths.length === 0) return;
      await run(paths.length, () => window.api.documents.uploadPaths(paths));
    },
    async remove(id) {
      await window.api.documents.remove(id);
      set({ docs: get().docs.filter((d) => d.id !== id) });
    },
  };
});
