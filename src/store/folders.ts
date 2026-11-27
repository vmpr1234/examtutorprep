import { create } from "zustand";
import { persist } from "zustand/middleware";

/** A label for documents. Each belongs to one workspace, so a student's folders never show for another student. */
export interface Folder {
  id: string;
  name: string;
  /** Workspace key (see lib/workspace.ts). */
  scope: string;
}

interface FoldersState {
  folders: Folder[];
  /** Returns the folder of that name in the workspace, creating it if needed. */
  ensure(name: string, scope: string): string | undefined;
  rename(id: string, name: string): void;
  remove(id: string): void;
  removeScope(scope: string): void;
}

export const useFolders = create<FoldersState>()(
  persist(
    (set, get) => ({
      folders: [],
      ensure(name, scope) {
        const clean = name.trim().slice(0, 40);
        if (!clean) return undefined;
        const found = get().folders.find((f) => f.scope === scope && f.name.toLowerCase() === clean.toLowerCase());
        if (found) return found.id;
        const id = crypto.randomUUID();
        set({ folders: [...get().folders, { id, name: clean, scope }] });
        return id;
      },
      rename(id, name) {
        const clean = name.trim().slice(0, 40);
        if (clean) set({ folders: get().folders.map((f) => (f.id === id ? { ...f, name: clean } : f)) });
      },
      remove: (id) => set({ folders: get().folders.filter((f) => f.id !== id) }),
      removeScope: (scope) => set({ folders: get().folders.filter((f) => f.scope !== scope) }),
    }),
    { name: "folders" },
  ),
);
