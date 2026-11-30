import { getTranslations } from "next-intl/server";

/**
 * Shared layout for the static legal pages (Phase 11): terms and
 * privacy. Copy lives in the `legal` message namespace; each page
 * passes its title key and its three section keys.
 */
export async function LegalPage({
  titleKey,
  sections,
}: {
  titleKey: "termsTitle" | "privacyTitle";
  sections: [string, string][];
}) {
  const t = await getTranslations("legal");
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 py-10">
      <h1 className="text-3xl font-black text-ink-900">{t(titleKey)}</h1>
      <p className="rounded-2xl border border-saffron-400/50 bg-saffron-100 px-5 py-4 text-sm leading-7 text-ink-700">
        {t("demoNote")}
      </p>
      {sections.map(([title, body]) => (
        <section key={title} className="flex flex-col gap-2">
          <h2 className="text-lg font-black text-leaf-800">{t(title as never)}</h2>
          <p className="text-sm leading-8 text-ink-700">{t(body as never)}</p>
        </section>
      ))}
    </div>
  );
}
