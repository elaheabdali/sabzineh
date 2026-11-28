import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { adminGuard } from "@/server/admin/page-guard";
import { setTicketStatusAction } from "@/server/admin/actions";
import { getTicketForAdmin, SupportError } from "@/server/support/service";
import { AdminNav } from "@/components/AdminNav";
import { AdminTicketReplyForm } from "@/components/TicketForms";
import { TicketStatusBadge, TicketThread } from "@/components/TicketThread";
import { Button } from "@sabzineh/ui";
import type { Locale } from "@/i18n/routing";

/** Admin ticket detail (Phase 5): conversation, reply, status control. */
export default async function AdminTicketPage({
  params,
}: {
  params: Promise<{ locale: Locale; id: string }>;
}) {
  const { locale, id } = await params;
  const guard = await adminGuard(locale, `/${locale}/admin/tickets/${id}`);
  if ("element" in guard) return guard.element;
  const t = await getTranslations("support");

  let ticket;
  try {
    ticket = await getTicketForAdmin(id);
  } catch (error) {
    if (error instanceof SupportError) notFound();
    throw error;
  }

  return (
    <div className="flex flex-col gap-6 pt-8" data-testid="admin-ticket-page">
      <AdminNav />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-black text-ink-900">{ticket.subject}</h1>
        <TicketStatusBadge status={ticket.status} />
      </div>

      <TicketThread ticket={ticket} viewerId={guard.session.id} locale={locale} />

      <div className="flex flex-wrap gap-2">
        {ticket.status !== "IN_PROGRESS" && ticket.status !== "CLOSED" ? (
          <form action={setTicketStatusAction}>
            <input type="hidden" name="ticketId" value={ticket.id} />
            <input type="hidden" name="status" value="IN_PROGRESS" />
            <Button type="submit" data-testid="ticket-to-progress">
              {t("markInProgress")}
            </Button>
          </form>
        ) : null}
        {ticket.status !== "CLOSED" ? (
          <form action={setTicketStatusAction}>
            <input type="hidden" name="ticketId" value={ticket.id} />
            <input type="hidden" name="status" value="CLOSED" />
            <Button type="submit" data-testid="ticket-close">
              {t("close")}
            </Button>
          </form>
        ) : (
          <form action={setTicketStatusAction}>
            <input type="hidden" name="ticketId" value={ticket.id} />
            <input type="hidden" name="status" value="OPEN" />
            <Button type="submit" data-testid="ticket-reopen">
              {t("reopen")}
            </Button>
          </form>
        )}
      </div>

      {ticket.status === "CLOSED" ? (
        <p className="rounded-2xl border border-cream-200 bg-cream-100 p-4 text-sm text-neutral-600">
          {t("closedNote")}
        </p>
      ) : (
        <section className="rounded-2xl border border-cream-200 bg-white p-6">
          <AdminTicketReplyForm ticketId={ticket.id} />
        </section>
      )}
    </div>
  );
}
