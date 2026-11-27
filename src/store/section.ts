import { create } from "zustand";
import type { Section } from "../lib/types";

/** Which part of the app is showing. */
export const useSection = create<{ section: Section; setSection(section: Section): void }>((set) => ({
  section: "exam",
  setSection: (section) => set({ section }),
}));
