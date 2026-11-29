"use client";

import { useEffect } from "react";
import { CheckCircle2, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useToastStore, type ToastItem } from "@/stores/toast";

function ToastCard({ toast }: { toast: ToastItem }) {
  const dismiss = useToastStore((state) => state.dismiss);

  useEffect(() => {
    const timer = setTimeout(() => dismiss(toast.id), 4000);
    return () => clearTimeout(timer);
  }, [toast.id, dismiss]);

  return (
    <div
      role="status"
      data-testid="toast"
      className="animate-fade-up pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-leaf-800 px-4 py-3 text-cream-50 shadow-lift"
    >
      <CheckCircle2 className="size-5 shrink-0 text-saffron-400" aria-hidden="true" />
      <p className="min-w-0 flex-1 truncate text-sm font-medium">{toast.title}</p>
      {toast.href && toast.linkLabel ? (
        <Link
          href={toast.href}
          onClick={() => dismiss(toast.id)}
          className="shrink-0 rounded-full bg-cream-50/15 px-3 py-1.5 text-xs font-bold transition-colors hover:bg-cream-50/25"
        >
          {toast.linkLabel}
        </Link>
      ) : null}
      <button
        type="button"
        aria-label="Close"
        onClick={() => dismiss(toast.id)}
        className="shrink-0 cursor-pointer rounded-full p-1 transition-colors hover:bg-cream-50/15"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Fixed bottom toast stack, mounted once in the locale layout. */
export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex flex-col items-center gap-2 px-4">
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
