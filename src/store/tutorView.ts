import { create } from "zustand";

/** What Tutor Prep is showing in the main area: the chat, or one of the tutor's tools. */
export type TutorView = "chat" | "plan" | "log" | "calendar" | "materials";

/** Details carried from one tool to another, e.g. a calendar lesson that opens as a new log entry. */
export interface Prefill {
  date?: string;
  topic?: string;
}

interface TutorViewState {
  view: TutorView;
  prefill?: Prefill;
  /** Opens a tool, or goes back to the chat if it's already open. */
  toggle(view: Exclude<TutorView, "chat">): void;
  go(view: TutorView, prefill?: Prefill): void;
  clearPrefill(): void;
}

export const useTutorView = create<TutorViewState>((set, get) => ({
  view: "chat",
  prefill: undefined,
  toggle: (view) => set({ view: get().view === view ? "chat" : view, prefill: undefined }),
  go: (view, prefill) => set({ view, prefill }),
  clearPrefill: () => set({ prefill: undefined }),
}));
