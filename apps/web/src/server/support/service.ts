import { getUserStore } from "@/lib/auth/store";
import { getBillingStore } from "@/server/billing/store";
import { notifyUser } from "@/server/notifications";
import {
  getDataStore,
  type TicketRecord,
  type TicketStatus,
  type TicketWithMessages,
} from "@/server/store";

/**
 * Support tickets (Phase 5) — the Ticket / TicketMessage schema has
 * existed since Week 6; this service is its first business logic.
 *
 * Rules:
 * - any signed-in user opens tickets about their own account;
 * - a customer reads and replies only to their own tickets, and
 *   cannot reply once a ticket is CLOSED;
 * - an admin reply moves OPEN → IN_PROGRESS and notifies the
 *   customer (persisted notification + SSE, like order events);
 * - admin status changes are audit-logged.
 */

export type SupportErrorCode =
  | "invalid-subject"
  | "invalid-text"
  | "not-found"
  | "ticket-closed"
  | "invalid-status";

export class SupportError extends Error {
  constructor(public readonly code: SupportErrorCode) {
    super(code);
    this.name = "SupportError";
  }
}

const SUBJECT_MIN = 3;
const SUBJECT_MAX = 120;
const TEXT_MAX = 2000;

function cleanSubject(raw: string): string {
  const subject = raw.trim();
  if (subject.length < SUBJECT_MIN || subject.length > SUBJECT_MAX) {
    throw new SupportError("invalid-subject");
  }
  return subject;
}

function cleanText(raw: string): string {
  const text = raw.trim();
  if (text.length === 0 || text.length > TEXT_MAX) throw new SupportError("invalid-text");
  return text;
}

export async function createTicket(
  userId: string,
  subjectRaw: string,
  textRaw: string,
): Promise<TicketWithMessages> {
  const subject = cleanSubject(subjectRaw);
  const text = cleanText(textRaw);
  return getDataStore().createTicket(userId, subject, text);
}

export async function listMyTickets(userId: string): Promise<TicketRecord[]> {
  return getDataStore().listTicketsByUser(userId);
}

export async function getMyTicket(userId: string, ticketId: string): Promise<TicketWithMessages> {
  const ticket = await getDataStore().getTicketWithMessages(ticketId);
  if (!ticket || ticket.userId !== userId) throw new SupportError("not-found");
  return ticket;
}

export async function replyAsCustomer(
  userId: string,
  ticketId: string,
  textRaw: string,
): Promise<TicketWithMessages> {
  const ticket = await getMyTicket(userId, ticketId);
  if (ticket.status === "CLOSED") throw new SupportError("ticket-closed");
  const text = cleanText(textRaw);
  await getDataStore().addTicketMessage(ticketId, userId, text);
  return (await getDataStore().getTicketWithMessages(ticketId))!;
}

export interface AdminTicketSummary extends TicketRecord {
  requesterName: string;
  requesterEmail: string;
}

export async function listTicketsForAdmin(): Promise<AdminTicketSummary[]> {
  const tickets = await getDataStore().listAllTickets();
  const users = getUserStore();
  return Promise.all(
    tickets.map(async (ticket) => {
      const requester = await users.findById(ticket.userId).catch(() => null);
      return {
        ...ticket,
        requesterName: requester?.name ?? "—",
        requesterEmail: requester?.email ?? "—",
      };
    }),
  );
}

export async function getTicketForAdmin(ticketId: string): Promise<TicketWithMessages> {
  const ticket = await getDataStore().getTicketWithMessages(ticketId);
  if (!ticket) throw new SupportError("not-found");
  return ticket;
}

export async function replyAsAdmin(
  adminId: string,
  ticketId: string,
  textRaw: string,
): Promise<TicketWithMessages> {
  const ticket = await getTicketForAdmin(ticketId);
  if (ticket.status === "CLOSED") throw new SupportError("ticket-closed");
  const text = cleanText(textRaw);
  await getDataStore().addTicketMessage(ticketId, adminId, text);
  if (ticket.status === "OPEN") {
    await getDataStore().setTicketStatus(ticketId, "IN_PROGRESS");
  }
  await notifyUser(ticket.userId, "ticket-reply", { ticketId, subject: ticket.subject });
  return (await getDataStore().getTicketWithMessages(ticketId))!;
}

const TICKET_STATUSES: TicketStatus[] = ["OPEN", "IN_PROGRESS", "CLOSED"];

export async function setTicketStatusAsAdmin(
  adminId: string,
  ticketId: string,
  status: string,
): Promise<TicketRecord> {
  if (!TICKET_STATUSES.includes(status as TicketStatus)) {
    throw new SupportError("invalid-status");
  }
  const updated = await getDataStore().setTicketStatus(ticketId, status as TicketStatus);
  if (!updated) throw new SupportError("not-found");
  await getBillingStore().createAuditLog({
    actorId: adminId,
    action: "ticket.status",
    entity: "Ticket",
    entityId: ticketId,
    meta: { status },
  });
  return updated;
}
