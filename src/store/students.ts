import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Student {
  id: string;
  name: string;
}

interface StudentsState {
  students: Student[];
  /** The student whose workspace is showing in Tutor Prep. Undefined is the general workspace. */
  activeId?: string;
  add(name: string): string | undefined;
  rename(id: string, name: string): void;
  select(id: string | undefined): void;
}

export const useStudents = create<StudentsState>()(
  persist(
    (set, get) => ({
      students: [],
      activeId: undefined,
      add(name) {
        const clean = name.trim().slice(0, 40);
        if (!clean) return undefined;
        const existing = get().students.find((s) => s.name.toLowerCase() === clean.toLowerCase());
        if (existing) {
          set({ activeId: existing.id });
          return existing.id;
        }
        const id = crypto.randomUUID();
        set({ students: [...get().students, { id, name: clean }], activeId: id });
        return id;
      },
      rename(id, name) {
        const clean = name.trim().slice(0, 40);
        if (clean) set({ students: get().students.map((s) => (s.id === id ? { ...s, name: clean } : s)) });
      },
      select: (activeId) => set({ activeId }),
    }),
    { name: "students" },
  ),
);

/** Removal lives in store/workspace.ts, which also clears everything that belonged to the student. */
export const studentName = (id: string | undefined) => useStudents.getState().students.find((s) => s.id === id)?.name;
