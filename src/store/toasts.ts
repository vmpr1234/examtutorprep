import { create } from "zustand";

export interface Toast {
  id: number;
  message: string;
  tone: "error" | "info";
}

interface ToastState {
  toasts: Toast[];
  push(message: string, tone?: Toast["tone"]): void;
  dismiss(id: number): void;
}

let nextId = 1;

export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  push(message, tone = "error") {
    const id = nextId++;
    set({ toasts: [...get().toasts, { id, message, tone }] });
    setTimeout(() => get().dismiss(id), 6000);
  },
  dismiss(id) {
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },
}));
