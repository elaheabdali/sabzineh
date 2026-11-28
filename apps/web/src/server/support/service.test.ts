import { beforeAll, describe, expect, it } from "vitest";
import { registerCustomer } from "@/lib/auth/service";
import {
  createTicket,
  getMyTicket,
  listMyTickets,
  listTicketsForAdmin,
  replyAsAdmin,
  replyAsCustomer,
  setTicketStatusAsAdmin,
  SupportError,
} from "./service";

let customerId: string;
let otherId: string;
let adminId: string;

beforeAll(async () => {
  const customer = await registerCustomer({
    name: "Ticket Customer",
    email: `ticket-customer-${Date.now()}@example.ir`,
    phone: "09120000001",
    password: "secret123",
  });
  customerId = customer.user.id;
  const other = await registerCustomer({
    name: "Other User",
    email: `ticket-other-${Date.now()}@example.ir`,
    phone: "09120000002",
    password: "secret123",
  });
  otherId = other.user.id;
  adminId = "u-admin";
});

describe("support tickets", () => {
  it("creates a ticket with its first message and lists it for the owner", async () => {
    const ticket = await createTicket(customerId, "مشکل در سفارش", "سفارشم هنوز نرسیده است.");
    expect(ticket.status).toBe("OPEN");
    expect(ticket.messages).toHaveLength(1);
    expect(ticket.messages[0].senderId).toBe(customerId);

    const mine = await listMyTickets(customerId);
    expect(mine.some((t) => t.id === ticket.id)).toBe(true);
    expect((await listMyTickets(otherId)).some((t) => t.id === ticket.id)).toBe(false);
  });

  it("rejects invalid subjects and empty messages", async () => {
    await expect(createTicket(customerId, "ab", "متن")).rejects.toMatchObject({ code: "invalid-subject" });
    await expect(createTicket(customerId, "موضوع درست", "   ")).rejects.toMatchObject({ code: "invalid-text" });
    await expect(createTicket(customerId, "موضوع درست", "   ")).rejects.toBeInstanceOf(SupportError);
  });

  it("hides other users' tickets", async () => {
    const ticket = await createTicket(customerId, "تیکت خصوصی", "فقط برای خودم.");
    await expect(getMyTicket(otherId, ticket.id)).rejects.toMatchObject({ code: "not-found" });
    await expect(replyAsCustomer(otherId, ticket.id, "دزدی")).rejects.toMatchObject({ code: "not-found" });
  });

  it("admin reply moves OPEN → IN_PROGRESS, notifies, and close blocks further replies", async () => {
    const ticket = await createTicket(customerId, "سؤال درباره باکس", "باکس هفته بعد چی دارد؟");
    const afterReply = await replyAsAdmin(adminId, ticket.id, "سلام، بررسی می‌کنیم.");
    expect(afterReply.status).toBe("IN_PROGRESS");
    expect(afterReply.messages).toHaveLength(2);

    const mine = await getMyTicket(customerId, ticket.id);
    expect(mine.messages[1].text).toContain("بررسی");

    const closed = await setTicketStatusAsAdmin(adminId, ticket.id, "CLOSED");
    expect(closed.status).toBe("CLOSED");
    await expect(replyAsCustomer(customerId, ticket.id, "ممنون")).rejects.toMatchObject({
      code: "ticket-closed",
    });
    await expect(replyAsAdmin(adminId, ticket.id, "پیگیری")).rejects.toMatchObject({
      code: "ticket-closed",
    });
  });

  it("admin queue includes the requester identity and validates status", async () => {
    const queue = await listTicketsForAdmin();
    expect(queue.length).toBeGreaterThan(0);
    expect(queue[0].requesterEmail).toContain("@");
    await expect(setTicketStatusAsAdmin(adminId, "missing-id", "CLOSED")).rejects.toMatchObject({
      code: "not-found",
    });
    const ticket = await createTicket(customerId, "تیکت وضعیت", "متن پیام.");
    await expect(setTicketStatusAsAdmin(adminId, ticket.id, "BOGUS")).rejects.toMatchObject({
      code: "invalid-status",
    });
  });
});
