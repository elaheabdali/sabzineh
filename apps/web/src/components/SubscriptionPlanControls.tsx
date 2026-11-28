import { getTranslations } from "next-intl/server";
import { Button } from "@sabzineh/ui";
import { changePlanAction, setAutoRenewAction } from "@/server/billing/actions";
import { formatPrice } from "@/lib/format";
import type { PlanSummary } from "@/server/billing/plans";
import type { SubscriptionRecord } from "@/server/billing/store";
import type { Locale } from "@/i18n/routing";

/**
 * Phase 6 controls on the current-subscription card: the
 * auto-renew toggle and change-plan buttons for every other plan
 * of the same kind (pro-rated wallet settlement happens server-side).
 */
export async function SubscriptionPlanControls({
  subscription,
  plans,
  locale,
}: {
  subscription: SubscriptionRecord;
  plans: PlanSummary[];
  locale: Locale;
}) {
  const t = await getTranslations("subscription");
  const others = plans.filter((p) => p.id !== subscription.planId);
  return (
    <div className="flex flex-col gap-3" data-testid="subscription-plan-controls">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-neutral-600">
          {t("autoRenew")}: {subscription.autoRenew ? t("autoRenewOn") : t("autoRenewOff")}
        </span>
        <form action={setAutoRenewAction}>
          <input type="hidden" name="subscriptionId" value={subscription.id} />
          <input type="hidden" name="autoRenew" value={subscription.autoRenew ? "false" : "true"} />
          <Button type="submit" variant="outline" data-testid="toggle-autorenew">
            {subscription.autoRenew ? t("disableAutoRenew") : t("enableAutoRenew")}
          </Button>
        </form>
      </div>
      {others.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-ink-900">{t("changePlan")}:</span>
          {others.map((plan) => (
            <form key={plan.id} action={changePlanAction}>
              <input type="hidden" name="subscriptionId" value={subscription.id} />
              <input type="hidden" name="planId" value={plan.id} />
              <Button
                type="submit"
                variant="outline"
                data-testid={`change-plan-${plan.id}`}
              >
                {plan.title} · {formatPrice(plan.price, locale)}
              </Button>
            </form>
          ))}
        </div>
      ) : null}
    </div>
  );
}
