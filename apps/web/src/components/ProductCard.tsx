import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatPrice } from "@/lib/format";
import { getVendorById, placeholderImage } from "@/data/seed";
import { AddToCartButton } from "./AddToCartButton";
import type { ProductDTO } from "@sabzineh/types";

interface ProductCardProps {
  product: ProductDTO;
  locale: "fa" | "en";
}

/**
 * Product tile (Phase 7 redesign, Direction A): real photography,
 * floating attribute badges (organic in leaf, local in clay,
 * discount in saffron), a soft layered shadow that lifts on hover
 * while the photo gently zooms.
 */
export function ProductCard({ product, locale }: ProductCardProps) {
  const vendor = getVendorById(product.vendorId);
  const t = useTranslations("card");
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round((1 - product.price / product.compareAtPrice) * 100)
      : 0;

  return (
    <article
      data-testid="product-card"
      className="group flex flex-col overflow-hidden rounded-3xl bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift"
    >
      <Link href={`/product/${product.slug}`} aria-label={product.title} className="relative block overflow-hidden">
        <Image
          src={product.images?.[0] ?? placeholderImage(product.title)}
          alt={product.title}
          width={800}
          height={800}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="aspect-square w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute start-3 top-3 flex flex-col items-start gap-1.5">
          {product.organic ? (
            <span className="rounded-full bg-leaf-600/95 px-2.5 py-1 text-[11px] font-bold text-white shadow-chip">
              {t("organic")}
            </span>
          ) : null}
          {product.local ? (
            <span className="rounded-full bg-clay-500/95 px-2.5 py-1 text-[11px] font-bold text-white shadow-chip">
              {t("local")}
            </span>
          ) : null}
        </div>
        {discount > 0 ? (
          <span className="absolute end-3 top-3 rounded-full bg-saffron-500 px-2.5 py-1 text-[11px] font-black text-ink-900 shadow-chip">
            {discount.toLocaleString(locale === "fa" ? "fa-IR" : "en-US")}٪ {t("off")}
          </span>
        ) : null}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 data-testid="product-title" className="text-sm font-bold leading-6 text-ink-900">
          <Link href={`/product/${product.slug}`} className="transition hover:text-leaf-700">
            {product.title}
          </Link>
        </h3>
        {vendor ? <p className="text-xs text-ink-500">{vendor.shopName}</p> : null}
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <p className="flex flex-col text-base font-black text-ink-900">
            {product.compareAtPrice ? (
              <span className="text-xs font-normal text-ink-500 line-through">
                {formatPrice(product.compareAtPrice, locale)}
              </span>
            ) : null}
            <span className="text-leaf-700">{formatPrice(product.price, locale)}</span>
          </p>
          <span
            className="flex items-center gap-1 rounded-full bg-saffron-100 px-2 py-0.5 text-xs font-bold text-saffron-600"
            aria-label={`Rating ${product.rating} of 5`}
          >
            ★ {product.rating.toLocaleString(locale === "fa" ? "fa-IR" : "en-US")}
          </span>
        </div>
        <AddToCartButton productId={product.id} disabled={product.stock === 0} />
      </div>
    </article>
  );
}
