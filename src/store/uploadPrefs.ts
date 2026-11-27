import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useUploadPrefs = create<{ askAfterUpload: boolean; setAsk(on: boolean): void }>()(
  persist((set) => ({ askAfterUpload: true, setAsk: (askAfterUpload) => set({ askAfterUpload }) }), { name: "upload-prefs" }),
);
