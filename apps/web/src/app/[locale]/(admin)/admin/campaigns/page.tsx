import { getTranslations } from "next-intl/server";
import { adminGuard } from "@/server/admin/page-guard";
import { listAdminCampaigns } from "@/server/admin/service";
import { deleteCampaignAction } from "@/server/admin/actions";
import { formatJalali } from "@/lib/format";
import { AdminNav } from "@/components/AdminNav";
import { AdminCampaignForm } from "@/components/AdminCampaignForm";
import { Button } from "@sabzineh/ui";
import type { Locale } from "@/i18n/routing";

/**
 * Admin campaigns (Phase 6): time-boxed promotions — create, edit,
 * delete. Live campaigns (active + inside their window) render on
 * the home page.
 */
export default async function AdminCampaignsPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const guard = await adminGuard(locale, `/${locale}/admin/campaigns`);
  if ("element" in guard) return guard.element;
  const t = await getTranslations("admin");
  const campaigns = await listAdminCampaigns();

  return (
    <div className="flex flex-col gap-8 pt-8" data-testid="admin-campaigns">
      <AdminNav />
      <h1 className="text-2xl font-black text-ink-900">{t("campaigns")}</h1>

      <section className="flex flex-col gap-3 rounded-2xl border border-cream-200 bg-white p-6">
        <h2 className="text-lg font-black text-ink-900">{t("createCampaign")}</h2>
        <AdminCampaignForm />
      </section>

      {campaigns.length === 0 ? (
        <p className="text-sm text-neutral-600">{t("noCampaigns")}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {campaigns.map((campaign) => (
            <li
              key={campaign.id}
              className="flex flex-col gap-3 rounded-2xl border border-cream-200 bg-white p-6"
              data-testid="admin-campaign-row"
              data-campaign-id={campaign.id}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-black text-ink-900">{campaign.title}</p>
                <p className="text-xs text-neutral-500">
                  {formatJalali(campaign.startsAt, locale)} — {formatJalali(campaign.endsAt, locale)}
                  {campaign.discountCode ? ` · ${campaign.discountCode}` : ""}
                </p>
              </div>
              <p className="text-sm text-neutral-600">{campaign.description}</p>
              <details>
                <summary className="cursor-pointer text-sm font-bold text-leaf-700">
                  {t("editCampaign")}
                </summary>
                <div className="pt-3">
                  <AdminCampaignForm campaign={campaign} />
                </div>
              </details>
              <form action={deleteCampaignAction}>
                <input type="hidden" name="campaignId" value={campaign.id} />
                <Button type="submit" variant="outline" data-testid={`campaign-delete-${campaign.id}`}>
                  {t("deleteCampaign")}
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
