import { getTranslations } from "next-intl/server";
import { formatJalali } from "@/lib/format";
import type { TicketStatus, TicketWithMessages } from "@/server/store";

/** Shared ticket conversation rendering (Phase 5) for the customer and admin pages. */

export async function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const t = await getTranslations("support");
  const label =
    status === "OPEN" ? t("statusOpen") : status === "IN_PROGRESS" ? t("statusInProgress") : t("statusClosed");
  const classes =
    status === "OPEN"
      ? "bg-amber-100 text-amber-800"
      : status === "IN_PROGRESS"
        ? "bg-sky-100 text-sky-800"
        : "bg-neutral-200 text-neutral-700";
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-bold ${classes}`}
      data-testid="ticket-status"
      data-status={status}
    >
      {label}
    </span>
  );
}

export async function TicketThread({
  ticket,
  viewerId,
  locale,
}: {
  ticket: TicketWithMessages;
  viewerId: string;
  locale: "fa" | "en";
}) {
  const t = await getTranslations("support");
  return (
    <ul className="flex flex-col gap-3" data-testid="ticket-thread">
      {ticket.messages.map((message) => {
        const own = message.senderId === viewerId;
        const fromSupport = !own && message.senderId !== ticket.userId;
        return (
          <li
            key={message.id}
            data-testid="ticket-message"
            data-own={own}
            className={`max-w-[85%] rounded-2xl border p-4 ${
              own
                ? "self-end border-leaf-200 bg-leaf-100/50"
                : "self-start border-cream-200 bg-white"
            }`}
          >
            <div className="mb-1 flex items-center gap-2 text-xs text-neutral-500">
              <span className="font-bold text-ink-900">
                {own ? t("you") : fromSupport ? t("supportTeam") : t("requester")}
              </span>
              <span>{formatJalali(message.createdAt, locale)}</span>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-6">{message.text}</p>
          </li>
        );
      })}
    </ul>
  );
}
