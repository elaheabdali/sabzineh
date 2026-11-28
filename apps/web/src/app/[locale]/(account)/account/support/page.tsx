import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getSession } from "@/lib/auth/guards";
import { formatJalali } from "@/lib/format";
import { listMyTickets } from "@/server/support/service";
import { NewTicketForm } from "@/components/TicketForms";
import { TicketStatusBadge } from "@/components/TicketThread";
import type { Locale } from "@/i18n/routing";

/** Customer support tickets (Phase 5): my tickets + open a new one. */
export default async function SupportPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const session = await getSession();
  if (!session) redirect(`/${locale}/auth/login?next=/${locale}/account/support`);
  const t = await getTranslations("support");
  const tickets = await listMyTickets(session.id);

  return (
    <div className="flex flex-col gap-8 pt-8" data-testid="support-page">
      <h1 className="text-2xl font-black text-ink-900">{t("title")}</h1>

      {tickets.length === 0 ? (
        <p className="text-sm text-neutral-600">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {tickets.map((ticket) => (
            <li key={ticket.id}>
              <Link
                href={`/account/support/${ticket.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cream-200 bg-white p-4 hover:border-leaf-200"
                data-testid="support-ticket-row"
                data-ticket-id={ticket.id}
              >
                <span className="font-bold text-ink-900">{ticket.subject}</span>
                <span className="flex items-center gap-3">
                  <span className="text-xs text-neutral-500">
                    {formatJalali(ticket.updatedAt, locale)}
                  </span>
                  <TicketStatusBadge status={ticket.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className="rounded-2xl border border-cream-200 bg-white p-6">
        <NewTicketForm />
      </section>
    </div>
  );
}
