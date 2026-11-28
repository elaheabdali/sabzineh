"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/guards";
import { createTicket, replyAsCustomer, SupportError } from "./service";

/** Customer support-ticket actions (Phase 5). Every action re-authenticates. */

export interface SupportActionState {
  error?: string;
  saved?: boolean;
}

function revalidateTickets(): void {
  for (const locale of ["fa", "en"]) {
    revalidatePath(`/${locale}/account/support`);
  }
}

export async function createTicketAction(
  _prev: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  const session = await requireSession();
  try {
    await createTicket(
      session.id,
      String(formData.get("subject") ?? ""),
      String(formData.get("text") ?? ""),
    );
  } catch (error) {
    if (error instanceof SupportError) return { error: error.code };
    console.error("createTicketAction failed", error);
    return { error: "unknown" };
  }
  revalidateTickets();
  return { saved: true };
}

export async function replyTicketAction(
  _prev: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  const session = await requireSession();
  const ticketId = String(formData.get("ticketId") ?? "");
  try {
    await replyAsCustomer(session.id, ticketId, String(formData.get("text") ?? ""));
  } catch (error) {
    if (error instanceof SupportError) return { error: error.code };
    console.error("replyTicketAction failed", error);
    return { error: "unknown" };
  }
  revalidateTickets();
  return { saved: true };
}
