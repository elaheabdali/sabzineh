import Image from "next/image";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buildCategoryTree, products, vendors } from "@/data/seed";
import { getDataStore } from "@/server/store";
import { listLiveCampaigns } from "@/server/admin/service";
import { ProductCard } from "@/components/ProductCard";
import { Reveal } from "@/components/Reveal";
import { RecommendationsSection } from "@/components/RecommendationsSection";
import { JsonLd } from "@/components/JsonLd";
import { websiteJsonLd } from "@/lib/seo";
import type { Locale } from "@/i18n/routing";

interface HomePageProps {
  params: Promise<{ locale: string }>;
}

/** Storefront home: hero banner, top-level categories, featured products. */
export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "fa") as Locale;
  const t = await getTranslations("home");
  const tree = buildCategoryTree();
  const featured = [...products].sort((a, b) => b.rating - a.rating).slice(0, 8);
  // Phase 3: banners come from the store (admin-managed in the
  // panel), active and inside their optional date window.
  const now = new Date();
  const banners = (await getDataStore().listBanners()).filter(
    (b) =>
      b.active &&
      (!b.startsAt || b.startsAt <= now) &&
      (!b.endsAt || b.endsAt >= now),
  );
  const hero = banners.find((b) => b.placement === "HOME_HERO");
  const strip = banners.find((b) => b.placement === "HOME_STRIP");

  const num = (n: number) => n.toLocaleString(loc === "fa" ? "fa-IR" : "en-US");
  const categoryImages: Record<string, string> = {
    "fruits-vegetables":
      "https://1ganf4wfusyxryi8.public.blob.vercel-storage.com/uploads/cmx05rcjd0000zsvu4oogilhc/133708d0-33ce-4ba3-a13b-c30508c02897-soD4QT8vDd8XQv6xnLpuh7a5P9YqId.jpg",
    dairy: "https://1ganf4wfusyxryi8.public.blob.vercel-storage.com/uploads/cmx05rcjd0000zsvu4oogilhc/33c345e1-c9d3-485f-adf5-bc346aed9b71-sV1iqqmqmkpNdZtocmGPJk2HoqR7Kd.jpg",
    "bread-grains":
      "https://1ganf4wfusyxryi8.public.blob.vercel-storage.com/uploads/cmx05rcjd0000zsvu4oogilhc/b29d0be6-d853-41fc-811a-794e79f8e9a4-luFbbgzjKYx9UZedZsDHawQFl3n1nc.jpg",
    "honey-jam":
      "https://1ganf4wfusyxryi8.public.blob.vercel-storage.com/uploads/cmx05rcjd0000zsvu4oogilhc/2867b958-d912-4b6a-9857-8a4213c0a349-kruUvTEij2DBt72gxlOWVCHVpnzxWK.jpg",
    "oils-spices":
      "https://1ganf4wfusyxryi8.public.blob.vercel-storage.com/uploads/cmx05rcjd0000zsvu4oogilhc/935eab0b-91da-4e03-a49b-136b953360f7-GdOE6g5xpu2dzTcOX6UwxhIyxA5uYx.jpg",
    drinks:
      "https://1ganf4wfusyxryi8.public.blob.vercel-storage.com/uploads/cmx05rcjd0000zsvu4oogilhc/a347d436-601a-4517-8360-e5a88816a62a-PF7pLGc2S9e6O1bfcx1pac8rlv33GJ.jpg",
  };

  return (
    <div className="flex flex-col gap-14 pt-8">
      <JsonLd data={websiteJsonLd(loc)} />
      {/* Phase 7 hero (Direction A): deep-leaf panel, real harvest
          photography, floating harvest card, animated stats. */}
      <section className="relative overflow-hidden rounded-[2.5rem] bg-leaf-800 text-white shadow-lift">
        <div className="grid items-center gap-8 px-6 py-10 sm:px-12 lg:grid-cols-2 lg:py-14">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-leaf-100 ring-1 ring-white/20">
              <span className="h-2 w-2 rounded-full bg-saffron-400" />
              {t("heroBadge")}
            </span>
            <h1 className="mt-4 max-w-xl text-3xl font-black leading-snug sm:text-[2.6rem] sm:leading-[1.25]">
              {t("heroTitle")}
            </h1>
            <p className="mt-3 max-w-lg text-base leading-8 text-leaf-100">{t("heroSubtitle")}</p>
            {hero ? <p className="mt-2 text-sm font-bold text-saffron-400">{hero.title}</p> : null}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/category/fruits-vegetables"
                className="rounded-full bg-clay-500 px-6 py-3 text-sm font-black text-white shadow-chip transition hover:bg-clay-600"
              >
                {t("heroCta")}
              </Link>
              <span className="text-xs text-leaf-200">{t("freeDeliveryNote")}</span>
            </div>
            <dl className="mt-9 flex gap-8 text-sm">
              <div>
                <dt className="sr-only">{t("statProducts")}</dt>
                <dd className="text-2xl font-black text-white">{num(120)}</dd>
                <dd className="mt-0.5 text-xs text-leaf-200">{t("statProducts")}</dd>
              </div>
              <div>
                <dt className="sr-only">{t("statVendors")}</dt>
                <dd className="text-2xl font-black text-white">{num(12)}</dd>
                <dd className="mt-0.5 text-xs text-leaf-200">{t("statVendors")}</dd>
              </div>
              <div>
                <dt className="sr-only">{t("statCategories")}</dt>
                <dd className="text-2xl font-black text-white">{num(50)}</dd>
                <dd className="mt-0.5 text-xs text-leaf-200">{t("statCategories")}</dd>
              </div>
            </dl>
          </div>
          <div className="relative mx-auto w-full max-w-lg">
            <Image
              src="https://1ganf4wfusyxryi8.public.blob.vercel-storage.com/uploads/cmx05rcjd0000zsvu4oogilhc/133708d0-33ce-4ba3-a13b-c30508c02897-soD4QT8vDd8XQv6xnLpuh7a5P9YqId.jpg"
              alt={t("heroTitle")}
              width={1200}
              height={900}
              priority
              sizes="(max-width: 1024px) 100vw, 512px"
              className="aspect-[4/3] w-full rounded-[2rem] object-cover shadow-lift"
            />
            <div className="absolute -bottom-5 start-5 animate-float rounded-2xl bg-white/95 px-4 py-3 text-ink-900 shadow-lift backdrop-blur">
              <p className="text-sm font-black text-leaf-800">{t("heroCardTitle")}</p>
              <p className="mt-0.5 text-xs text-ink-500">{t("heroCardText")}</p>
            </div>
          </div>
        </div>
      </section>

      {strip ? (
        <section
          aria-label={strip.title}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-leaf-200 bg-leaf-50 px-5 py-4"
        >
          <p className="text-sm font-bold text-leaf-800">{strip.title}</p>
          {strip.linkUrl ? (
            <Link href={strip.linkUrl.replace(/^\/(fa|en)/, "")} className="text-sm font-bold text-leaf-700 hover:underline">
              {t("heroCta")}
            </Link>
          ) : null}
        </section>
      ) : null}

      <Suspense fallback={null}>
        <HomeCampaigns codeLabel={t("campaignCode")} ctaLabel={t("heroCta")} />
      </Suspense>

      <Reveal>
        <section aria-labelledby="home-categories">
          <h2 id="home-categories" className="flex items-center gap-3 text-2xl font-black text-ink-900">
            {t("categories")}
            <span className="h-1.5 w-10 rounded-full bg-saffron-500" aria-hidden="true" />
          </h2>
          <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {tree.map((node) => (
              <li key={node.id}>
                <Link
                  href={`/category/${node.slug}`}
                  className="group block overflow-hidden rounded-3xl bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift"
                >
                  <Image
                    src={categoryImages[node.slug] ?? categoryImages["fruits-vegetables"]}
                    alt={loc === "fa" ? node.nameFa : node.nameEn}
                    width={600}
                    height={450}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
                    className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <span className="block p-3.5">
                    <span className="block text-sm font-bold text-ink-900">
                      {loc === "fa" ? node.nameFa : node.nameEn}
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-500">
                      {num(node.productCount)} {t("allProducts")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </Reveal>

      <Reveal>
        <section aria-labelledby="home-featured">
          <div className="flex items-baseline justify-between">
            <h2 id="home-featured" className="flex items-center gap-3 text-2xl font-black text-ink-900">
              {t("featured")}
              <span className="h-1.5 w-10 rounded-full bg-saffron-500" aria-hidden="true" />
            </h2>
            <Link href="/category/fruits-vegetables" className="text-sm font-bold text-leaf-700 hover:underline">
              {t("allProducts")}
            </Link>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} locale={loc} />
            ))}
          </div>
        </section>
      </Reveal>

      <RecommendationsSection locale={loc} />

      <Reveal>
        <section aria-labelledby="home-vendors">
          <h2 id="home-vendors" className="flex items-center gap-3 text-2xl font-black text-ink-900">
            {t("vendors")}
            <span className="h-1.5 w-10 rounded-full bg-saffron-500" aria-hidden="true" />
          </h2>
          <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {vendors.slice(0, 8).map((vendor) => (
              <li
                key={vendor.id}
                className="flex items-center gap-3 rounded-3xl bg-white p-4 shadow-card transition duration-300 hover:-translate-y-0.5 hover:shadow-lift"
              >
                <span
                  aria-hidden="true"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-leaf-100 text-lg font-black text-leaf-800"
                >
                  {vendor.shopName.trim().charAt(0)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-ink-900">{vendor.shopName}</span>
                  <span className="mt-0.5 block text-xs text-ink-500">
                    {vendor.city} · ★ {vendor.rating.toLocaleString(loc === "fa" ? "fa-IR" : "en-US")}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </Reveal>
    </div>
  );
}

/**
 * Phase 11: campaigns stream in behind Suspense so the hero and
 * categories render immediately instead of blocking on the store.
 */
async function HomeCampaigns({ codeLabel, ctaLabel }: { codeLabel: string; ctaLabel: string }) {
  const campaigns = await listLiveCampaigns(new Date());
  return campaigns.map((campaign) => (
    <section
      key={campaign.id}
      aria-label={campaign.title}
      data-testid="home-campaign"
      className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-saffron-400/50 bg-saffron-100 px-5 py-4 shadow-card"
    >
      <div className="flex flex-col gap-1">
        <p className="text-sm font-black text-ink-900">{campaign.title}</p>
        <p className="text-sm text-ink-700">{campaign.description}</p>
        {campaign.discountCode ? (
          <p className="text-xs font-bold text-clay-700">
            {codeLabel}: <span dir="ltr">{campaign.discountCode}</span>
          </p>
        ) : null}
      </div>
      {campaign.linkUrl ? (
        <Link
          href={campaign.linkUrl.replace(/^\/(fa|en)/, "")}
          className="rounded-full bg-clay-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-clay-600"
        >
          {ctaLabel}
        </Link>
      ) : null}
    </section>
  ))
}
