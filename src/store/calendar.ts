import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CalendarLesson } from "../lib/tutor";

interface CalendarState {
  lessons: CalendarLesson[];
  add(lesson: Omit<CalendarLesson, "id">): string;
  update(id: string, patch: Partial<Omit<CalendarLesson, "id">>): void;
  remove(id: string): void;
  removeStudent(studentId: string): void;
}

export const useCalendar = create<CalendarState>()(
  persist(
    (set, get) => ({
      lessons: [],
      add(lesson) {
        const id = crypto.randomUUID();
        set({ lessons: [...get().lessons, { ...lesson, id }] });
        return id;
      },
      update: (id, patch) => set({ lessons: get().lessons.map((l) => (l.id === id ? { ...l, ...patch } : l)) }),
      remove: (id) => set({ lessons: get().lessons.filter((l) => l.id !== id) }),
      removeStudent: (studentId) => set({ lessons: get().lessons.filter((l) => l.studentId !== studentId) }),
    }),
    { name: "calendar" },
  ),
);
