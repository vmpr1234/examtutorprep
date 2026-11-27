import { create } from "zustand";
import { persist } from "zustand/middleware";
import { SECTIONS } from "../lib/sections";
import type { Section, UploadedDoc } from "../lib/types";
import { useSettings } from "./settings";
import { useToasts } from "./toasts";

interface ProfileState {
  name: string;
  /** What the AI is told its purpose is, per section. Editable. */
  focus: Record<Section, string>;
  /** Short notes picked up from uploads and editable, per workspace so a student's notes stay with them. */
  context: Record<string, string>;
  /** Uploads currently being read for context, per workspace (not saved). */
  learning: Record<string, number>;
  setName(name: string): void;
  setFocus(section: Section, text: string): void;
  resetFocus(section: Section): void;
  setContext(key: string, text: string): void;
  clearContext(key: string): void;
  /** Adds short facts from newly uploaded documents to a workspace's context. */
  learnFrom(section: Section, key: string, docs: UploadedDoc[]): Promise<void>;
}

export const useProfile = create<ProfileState>()(
  persist(
    (set, get) => ({
      name: "",
      focus: { exam: SECTIONS.exam.defaultFocus, lesson: SECTIONS.lesson.defaultFocus },
      context: { exam: "", lesson: "" },
      learning: { exam: 0, lesson: 0 },

      setName: (name) => set({ name }),
      setFocus: (section, text) => set({ focus: { ...get().focus, [section]: text } }),
      resetFocus: (section) => get().setFocus(section, SECTIONS[section].defaultFocus),
      setContext: (key, text) => set({ context: { ...get().context, [key]: text } }),
      clearContext(key) {
        const { [key]: _gone, ...rest } = get().context;
        set({ context: rest });
      },

      async learnFrom(section, key, docs) {
        if (docs.length === 0 || !useSettings.getState().hasApiKey) return;
        const bump = (by: number) => set({ learning: { ...get().learning, [key]: (get().learning[key] ?? 0) + by } });
        bump(1);
        const outcome = await window.api.context.derive(
          docs.map((d) => d.id),
          section,
          get().context[key] ?? "",
        );
        bump(-1);
        if (!outcome.ok) {
          useToasts.getState().push(`Couldn't pick up context from your files: ${outcome.error}`, "info");
          return;
        }
        const current = get().context[key] ?? "";
        const fresh = outcome.value.filter((fact) => !current.toLowerCase().includes(fact.toLowerCase()));
        if (fresh.length > 0) {
          get().setContext(key, [current.trim(), ...fresh.map((f) => `- ${f}`)].filter(Boolean).join("\n"));
        }
      },
    }),
    {
      name: "exam-prep-profile",
      partialize: ({ name, focus, context }) => ({ name, focus, context }),
    },
  ),
);
