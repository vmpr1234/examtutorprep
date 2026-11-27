import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { MaterialRequest } from "../lib/ipc";
import { logForAi, normaliseMarked, type MarkedItem, type MarkedWork, type MaterialSet } from "../lib/tutor";
import { docsFor, useDocuments } from "./documents";
import { useLessonLog } from "./lessonLog";
import { useProfile } from "./profile";
import { studentName, useStudents } from "./students";
import { useToasts } from "./toasts";
import { currentWorkspaceKey } from "./workspace";

export interface GenerateOptions {
  kind: MaterialRequest["kind"];
  topic: string;
  count: number;
  level: MaterialRequest["level"];
  notes: string;
  /** Use this workspace's files and lesson log to pitch the questions. */
  useStudentInfo: boolean;
}

interface MaterialsState {
  sets: Record<string, MaterialSet[]>;
  marked: Record<string, MarkedWork[]>;
  busy: { generate: boolean; differentiate: boolean; mark: boolean };
  generate(options: GenerateOptions): Promise<string | undefined>;
  differentiate(setId: string): Promise<void>;
  markWork(options: { workDocId: string; guideDocId?: string; subject: string }): Promise<string | undefined>;
  removeSet(id: string): void;
  removeMarked(id: string): void;
  updateItem(workId: string, itemId: string, patch: Partial<Omit<MarkedItem, "id">>): void;
  updateMarked(workId: string, patch: Partial<Omit<MarkedWork, "id" | "items">>): void;
  clear(key: string): void;
}

/**
 * What the AI may know about the student: their name, notes and recent lessons, all from this
 * workspace only. Outside a student's workspace it gets just that workspace's own notes.
 */
export function studentContextFor(key: string, studentId: string | undefined): string {
  const notes = useProfile.getState().context[key] ?? "";
  const log = logForAi(useLessonLog.getState().entries[key] ?? []);
  return [
    studentId ? `Student: ${studentName(studentId)}` : "",
    notes && `Notes:\n${notes}`,
    log && `Recent lessons:\n${log}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export const useMaterials = create<MaterialsState>()(
  persist(
    (set, get) => {
      const fail = (message: string) => useToasts.getState().push(message);
      const setsOf = (key: string) => get().sets[key] ?? [];
      const markedOf = (key: string) => get().marked[key] ?? [];
      const patchBusy = (b: Partial<MaterialsState["busy"]>) => set({ busy: { ...get().busy, ...b } });

      const workspace = () => {
        const key = currentWorkspaceKey();
        const studentId = useStudents.getState().activeId;
        return { key, studentId, context: studentContextFor(key, studentId) };
      };
      const docIdsFor = (studentId: string | undefined) =>
        docsFor(useDocuments.getState().docs, "lesson", studentId).map((d) => d.id);

      return {
        sets: {},
        marked: {},
        busy: { generate: false, differentiate: false, mark: false },

        async generate(options) {
          const { key, studentId, context } = workspace();
          patchBusy({ generate: true });
          try {
            const outcome = await window.api.tutor.generate({
              kind: options.kind,
              topic: options.topic,
              count: options.count,
              level: options.level,
              notes: options.notes,
              docIds: options.useStudentInfo ? docIdsFor(studentId) : [],
              studentContext: options.useStudentInfo ? context : "",
            });
            if (!outcome.ok) return void fail(outcome.error);
            const id = crypto.randomUUID();
            const item: MaterialSet = {
              id,
              createdAt: Date.now(),
              kind: options.kind,
              topic: options.topic,
              level: options.level,
              standard: outcome.value,
            };
            set({ sets: { ...get().sets, [key]: [item, ...setsOf(key)] } });
            return id;
          } catch {
            fail("Couldn't make that. Try again.");
          } finally {
            patchBusy({ generate: false });
          }
        },

        async differentiate(setId) {
          const { key, studentId, context } = workspace();
          const item = setsOf(key).find((s) => s.id === setId);
          if (!item) return;
          patchBusy({ differentiate: true });
          try {
            const outcome = await window.api.tutor.differentiate({
              material: item.standard,
              docIds: docIdsFor(studentId),
              studentContext: context,
            });
            if (!outcome.ok) return void fail(outcome.error);
            set({
              sets: {
                ...get().sets,
                [key]: setsOf(key).map((s) => (s.id === setId ? { ...s, support: outcome.value.support, stretch: outcome.value.stretch } : s)),
              },
            });
          } catch {
            fail("Couldn't make the versions. Try again.");
          } finally {
            patchBusy({ differentiate: false });
          }
        },

        async markWork({ workDocId, guideDocId, subject }) {
          const { key, context } = workspace();
          const doc = useDocuments.getState().docs.find((d) => d.id === workDocId);
          if (!doc) return;
          patchBusy({ mark: true });
          try {
            const outcome = await window.api.tutor.markWork({ workDocId, guideDocId, subject, studentContext: context });
            if (!outcome.ok) return void fail(outcome.error);
            const work = normaliseMarked(outcome.value, { docName: doc.name, subject }, () => crypto.randomUUID());
            set({ marked: { ...get().marked, [key]: [work, ...markedOf(key)] } });
            return work.id;
          } catch {
            fail("Couldn't mark that. Try again.");
          } finally {
            patchBusy({ mark: false });
          }
        },

        removeSet(id) {
          const key = currentWorkspaceKey();
          set({ sets: { ...get().sets, [key]: setsOf(key).filter((s) => s.id !== id) } });
        },
        removeMarked(id) {
          const key = currentWorkspaceKey();
          set({ marked: { ...get().marked, [key]: markedOf(key).filter((m) => m.id !== id) } });
        },
        updateItem(workId, itemId, patch) {
          const key = currentWorkspaceKey();
          set({
            marked: {
              ...get().marked,
              [key]: markedOf(key).map((m) =>
                m.id === workId ? { ...m, items: m.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) } : m,
              ),
            },
          });
        },
        updateMarked(workId, patch) {
          const key = currentWorkspaceKey();
          set({ marked: { ...get().marked, [key]: markedOf(key).map((m) => (m.id === workId ? { ...m, ...patch } : m)) } });
        },
        clear(key) {
          const { [key]: _s, ...sets } = get().sets;
          const { [key]: _m, ...marked } = get().marked;
          set({ sets, marked });
        },
      };
    },
    { name: "materials", partialize: ({ sets, marked }) => ({ sets, marked }) },
  ),
);
