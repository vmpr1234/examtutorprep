import { create } from "zustand";

interface SettingsState {
  /** undefined until the first check completes. */
  hasApiKey?: boolean;
  dialogOpen: boolean;
  load(): Promise<void>;
  openDialog(): void;
  closeDialog(): void;
  saveKey(key: string): Promise<string | undefined>;
  clearKey(): Promise<void>;
}

export const useSettings = create<SettingsState>((set) => ({
  dialogOpen: false,
  async load() {
    const hasApiKey = await window.api.settings.hasApiKey();
    set({ hasApiKey, dialogOpen: !hasApiKey });
  },
  openDialog: () => set({ dialogOpen: true }),
  closeDialog: () => set({ dialogOpen: false }),
  /** Returns an error message, or undefined on success. */
  async saveKey(key) {
    const result = await window.api.settings.setApiKey(key);
    if (!result.ok) return result.error;
    set({ hasApiKey: true, dialogOpen: false });
    return undefined;
  },
  async clearKey() {
    await window.api.settings.clearApiKey();
    set({ hasApiKey: false, dialogOpen: true });
  },
}));
