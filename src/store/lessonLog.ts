import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { LogEntry } from "../lib/tutor";

interface LessonLogState {
  /** One log per workspace, so each student's history stays with them. */
  entries: Record<string, LogEntry[]>;
  add(key: string, entry: Omit<LogEntry, "id">): string;
  update(key: string, id: string, patch: Partial<Omit<LogEntry, "id">>): void;
  remove(key: string, id: string): void;
  clear(key: string): void;
}

export const useLessonLog = create<LessonLogState>()(
  persist(
    (set, get) => ({
      entries: {},
      add(key, entry) {
        const id = crypto.randomUUID();
        set({ entries: { ...get().entries, [key]: [...(get().entries[key] ?? []), { ...entry, id }] } });
        return id;
      },
      update: (key, id, patch) =>
        set({ entries: { ...get().entries, [key]: (get().entries[key] ?? []).map((e) => (e.id === id ? { ...e, ...patch } : e)) } }),
      remove: (key, id) => set({ entries: { ...get().entries, [key]: (get().entries[key] ?? []).filter((e) => e.id !== id) } }),
      clear(key) {
        const { [key]: _gone, ...rest } = get().entries;
        set({ entries: rest });
      },
    }),
    { name: "lesson-log" },
  ),
);
