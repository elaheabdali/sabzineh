import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSession } from "@/lib/auth/guards";
import { getMyTicket, SupportError } from "@/server/support/service";
import { TicketReplyForm } from "@/components/TicketForms";
import { TicketStatusBadge, TicketThread } from "@/components/TicketThread";
import type { Locale } from "@/i18n/routing";

/** One of my support tickets (Phase 5): conversation + reply. */
export default async function SupportTicketPage({
  params,
}: {
  params: Promise<{ locale: Locale; id: string }>;
}) {
  const { locale, id } = await params;
  const session = await getSession();
  if (!session) redirect(`/${locale}/auth/login?next=/${locale}/account/support/${id}`);
  const t = await getTranslations("support");

  let ticket;
  try {
    ticket = await getMyTicket(session.id, id);
  } catch (error) {
    if (error instanceof SupportError) notFound();
    throw error;
  }

  return (
    <div className="flex flex-col gap-6 pt-8" data-testid="support-ticket-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-black text-ink-900">{ticket.subject}</h1>
        <TicketStatusBadge status={ticket.status} />
      </div>

      <TicketThread ticket={ticket} viewerId={session.id} locale={locale} />

      {ticket.status === "CLOSED" ? (
        <p className="rounded-2xl border border-cream-200 bg-cream-100 p-4 text-sm text-neutral-600">
          {t("closedNote")}
        </p>
      ) : (
        <section className="rounded-2xl border border-cream-200 bg-white p-6">
          <TicketReplyForm ticketId={ticket.id} />
        </section>
      )}
    </div>
  );
}
