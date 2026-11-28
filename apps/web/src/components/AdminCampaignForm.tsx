"use client";

import type { FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@sabzineh/ui";
import { createCampaignAction, updateCampaignAction } from "@/server/admin/actions";
import type { CampaignRecord } from "@/server/store";

function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Admin campaign form (Phase 6): create, or edit with every field posted. */
export function AdminCampaignForm({ campaign }: { campaign?: CampaignRecord }) {
  const t = useTranslations("admin");
  const router = useRouter();

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if (campaign) {
      formData.set("campaignId", campaign.id);
      await updateCampaignAction(formData);
    } else {
      await createCampaignAction(formData);
      event.currentTarget.reset();
    }
    router.refresh();
  };

  const inputClass = "rounded-xl border border-cream-200 bg-white px-3 py-2 text-sm";
  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-3"
      data-testid={campaign ? `campaign-form-${campaign.id}` : "campaign-form"}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          {t("campaignTitle")}
          <input name="title" required defaultValue={campaign?.title ?? ""} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t("campaignDiscountCode")}
          <input
            name="discountCode"
            defaultValue={campaign?.discountCode ?? ""}
            className={inputClass}
            dir="ltr"
          />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        {t("campaignDescription")}
        <textarea
          name="description"
          required
          rows={2}
          defaultValue={campaign?.description ?? ""}
          className={inputClass}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          {t("campaignLink")}
          <input name="linkUrl" defaultValue={campaign?.linkUrl ?? ""} className={inputClass} dir="ltr" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t("startsAt")}
          <input
            name="startsAt"
            type="datetime-local"
            required
            defaultValue={campaign ? toLocalInput(new Date(campaign.startsAt)) : ""}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t("endsAt")}
          <input
            name="endsAt"
            type="datetime-local"
            required
            defaultValue={campaign ? toLocalInput(new Date(campaign.endsAt)) : ""}
            className={inputClass}
          />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input name="active" type="checkbox" defaultChecked={campaign?.active ?? true} />
        {t("active")}
      </label>
      <Button type="submit" data-testid="campaign-submit">
        {campaign ? t("editCampaign") : t("createCampaign")}
      </Button>
    </form>
  );
}
