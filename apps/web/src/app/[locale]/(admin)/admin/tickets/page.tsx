import { getTranslations } from "next-intl/server";
import { adminGuard } from "@/server/admin/page-guard";
import { listTicketsForAdmin } from "@/server/support/service";
import { formatJalali } from "@/lib/format";
import { Link } from "@/i18n/navigation";
import { AdminNav } from "@/components/AdminNav";
import { TicketStatusBadge } from "@/components/TicketThread";
import type { Locale } from "@/i18n/routing";

/** Admin support queue (Phase 5): every ticket, most recently updated first. */
export default async function AdminTicketsPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const guard = await adminGuard(locale, `/${locale}/admin/tickets`);
  if ("element" in guard) return guard.element;
  const t = await getTranslations("admin");
  const ts = await getTranslations("support");
  const tickets = await listTicketsForAdmin();

  return (
    <div className="flex flex-col gap-8 pt-8" data-testid="admin-tickets">
      <AdminNav />
      <h1 className="text-2xl font-black text-ink-900">{t("tickets")}</h1>

      {tickets.length === 0 ? (
        <p className="text-sm text-neutral-600">{ts("queueEmpty")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {tickets.map((ticket) => (
            <li key={ticket.id}>
              <Link
                href={`/admin/tickets/${ticket.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cream-200 bg-white p-4 hover:border-leaf-200"
                data-testid="admin-ticket-row"
                data-ticket-id={ticket.id}
              >
                <span className="flex flex-col">
                  <span className="font-bold text-ink-900">{ticket.subject}</span>
                  <span className="text-xs text-neutral-500">
                    {ticket.requesterName} · {ticket.requesterEmail}
                  </span>
                </span>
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
    </div>
  );
}
