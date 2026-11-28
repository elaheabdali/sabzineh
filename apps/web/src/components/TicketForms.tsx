"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@sabzineh/ui";
import {
  createTicketAction,
  replyTicketAction,
  type SupportActionState,
} from "@/server/support/actions";
import {
  adminReplyTicketAction,
  type AdminActionState,
} from "@/server/admin/actions";

/** Support-ticket forms (Phase 5): new ticket + replies for both sides. */

export function NewTicketForm() {
  const t = useTranslations("support");
  const [state, action, pending] = useActionState<SupportActionState, FormData>(
    createTicketAction,
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.saved) formRef.current?.reset();
  }, [state.saved]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3" data-testid="new-ticket-form">
      <h2 className="text-lg font-black text-ink-900">{t("newTicket")}</h2>
      <label className="flex flex-col gap-1 text-sm">
        {t("subject")}
        <input
          name="subject"
          required
          minLength={3}
          maxLength={120}
          className="rounded-xl border border-cream-200 bg-white px-3 py-2"
          data-testid="ticket-subject"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t("message")}
        <textarea
          name="text"
          required
          maxLength={2000}
          rows={4}
          className="rounded-xl border border-cream-200 bg-white px-3 py-2"
          data-testid="ticket-text"
        />
      </label>
      {state.error ? (
        <p role="alert" className="text-sm font-medium text-red-700" data-testid="ticket-error">
          {t("error")}: {state.error}
        </p>
      ) : null}
      {state.saved ? (
        <p role="status" className="text-sm font-medium text-leaf-700" data-testid="ticket-created">
          {t("created")}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} data-testid="ticket-submit">
        {t("send")}
      </Button>
    </form>
  );
}

export function TicketReplyForm({ ticketId }: { ticketId: string }) {
  const t = useTranslations("support");
  const [state, action, pending] = useActionState<SupportActionState, FormData>(
    replyTicketAction,
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.saved) formRef.current?.reset();
  }, [state.saved]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3" data-testid="ticket-reply-form">
      <input type="hidden" name="ticketId" value={ticketId} />
      <label className="flex flex-col gap-1 text-sm">
        {t("reply")}
        <textarea
          name="text"
          required
          maxLength={2000}
          rows={3}
          className="rounded-xl border border-cream-200 bg-white px-3 py-2"
          data-testid="ticket-reply-text"
        />
      </label>
      {state.error ? (
        <p role="alert" className="text-sm font-medium text-red-700" data-testid="ticket-error">
          {t("error")}: {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} data-testid="ticket-reply-submit">
        {t("send")}
      </Button>
    </form>
  );
}

export function AdminTicketReplyForm({ ticketId }: { ticketId: string }) {
  const t = useTranslations("support");
  const [state, action, pending] = useActionState<AdminActionState, FormData>(
    adminReplyTicketAction,
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.saved) formRef.current?.reset();
  }, [state.saved]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3" data-testid="admin-ticket-reply-form">
      <input type="hidden" name="ticketId" value={ticketId} />
      <label className="flex flex-col gap-1 text-sm">
        {t("reply")}
        <textarea
          name="text"
          required
          maxLength={2000}
          rows={3}
          className="rounded-xl border border-cream-200 bg-white px-3 py-2"
          data-testid="admin-ticket-reply-text"
        />
      </label>
      {state.error ? (
        <p role="alert" className="text-sm font-medium text-red-700" data-testid="ticket-error">
          {t("error")}: {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} data-testid="admin-ticket-reply-submit">
        {t("send")}
      </Button>
    </form>
  );
}
