"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@sabzineh/ui";
import { walletTopUpAction } from "@/server/checkout/actions";
import { formatPrice } from "@/lib/format";
import type { Locale } from "@/i18n/routing";

const QUICK_AMOUNTS = [100_000, 250_000, 500_000, 1_000_000];

/**
 * Wallet top-up (Phase 6 UI for the Phase 2 backend): pick or type
 * an amount, then continue to the payment gateway; the wallet is
 * credited by the gateway callback once payment verifies.
 */
export function WalletTopUpForm({ locale }: { locale: Locale }) {
  const t = useTranslations("account");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("invalid-topup");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await walletTopUpAction(value, locale);
    if (result.ok && result.paymentUrl) {
      window.location.href = result.paymentUrl;
      return;
    }
    setBusy(false);
    setError(result.error ?? "unknown");
  };

  return (
    <section
      className="flex flex-col gap-3 rounded-2xl border border-cream-200 bg-white p-6"
      data-testid="wallet-topup"
    >
      <h2 className="text-lg font-black text-ink-900">{t("topUpTitle")}</h2>
      <div className="flex flex-wrap gap-2">
        {QUICK_AMOUNTS.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setAmount(String(value))}
            className="cursor-pointer rounded-full bg-cream-100 px-4 py-2 text-sm font-bold text-ink-900 hover:bg-leaf-100"
            data-testid={`topup-quick-${value}`}
          >
            {formatPrice(value, locale)}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-1 text-sm">
        {t("topUpAmount")}
        <input
          type="number"
          min={1}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          className="rounded-xl border border-cream-200 bg-white px-3 py-2"
          data-testid="topup-amount"
        />
      </label>
      {error ? (
        <p role="alert" className="text-sm font-medium text-red-700" data-testid="topup-error">
          {t("topUpError")}: {error}
        </p>
      ) : null}
      <Button type="button" onClick={submit} disabled={busy} data-testid="topup-submit">
        {t("topUpSubmit")}
      </Button>
    </section>
  );
}
