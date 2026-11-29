import { create } from "zustand";

export interface ToastItem {
  id: number;
  title: string;
  /** Optional link rendered inside the toast (e.g. view cart). */
  href?: string;
  linkLabel?: string;
}

interface ToastState {
  toasts: ToastItem[];
  show: (toast: Omit<ToastItem, "id">) => void;
  dismiss: (id: number) => void;
}

let nextId = 1;

/** Minimal toast store — no library, auto-dismiss handled by the Toaster. */
export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  show: (toast) =>
    set((state) => ({ toasts: [...state.toasts.slice(-2), { ...toast, id: nextId++ }] })),
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));
