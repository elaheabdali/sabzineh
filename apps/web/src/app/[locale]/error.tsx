"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/**
 * Branded error boundary (Phase 11): a crashed segment shows a
 * recoverable Sabzineh page with a retry button instead of the
 * framework's default error screen. The error is logged client-side;
 * server components log their own causes server-side.
 */
export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("errors");

  useEffect(() => {
    console.error("Route error boundary:", error);
  }, [error]);

  return (
    <div className="flex flex-col items-center gap-4 py-24 text-center">
      <span
        aria-hidden="true"
        className="flex h-16 w-16 items-center justify-center rounded-[1.25rem] bg-clay-100 text-3xl"
      >
        🌧️
      </span>
      <h1 className="text-2xl font-black text-ink-900">{t("title")}</h1>
      <p className="max-w-md text-sm leading-7 text-ink-500">{t("text")}</p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-full bg-leaf-700 px-6 py-3 text-sm font-black text-white shadow-chip transition hover:bg-leaf-800"
        >
          {t("retry")}
        </button>
        <Link
          href="/"
          className="rounded-full bg-white px-6 py-3 text-sm font-bold text-leaf-800 shadow-card transition hover:shadow-lift"
        >
          {t("home")}
        </Link>
      </div>
    </div>
  );
}
