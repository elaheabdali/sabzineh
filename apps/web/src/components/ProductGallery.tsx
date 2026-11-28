"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { placeholderImage } from "@/data/seed";

/**
 * Product gallery: one large image + thumbnails.
 * Uploaded images (Week 5) are shown when present; otherwise the
 * deterministic SVG placeholders (no CDN) from before.
 */
export function ProductGallery({ title, images }: { title: string; images?: string[] }) {
  const t = useTranslations("product");
  const [selected, setSelected] = useState(0);
  const galleryImages =
    images && images.length > 0
      ? images
      : [0, 1, 2].map((variant) => placeholderImage(title, variant));
  return (
    <div className="flex flex-col gap-3" role="group" aria-label={t("gallery")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={galleryImages[selected]}
        alt={title}
        width={800}
        height={800}
        data-testid="gallery-main"
        className="aspect-square w-full rounded-[2rem] object-cover shadow-card"
      />
      <div className="flex gap-2" role="tablist" aria-label={t("gallery")}>
        {galleryImages.map((src, index) => (
          <button
            key={index}
            type="button"
            role="tab"
            aria-selected={selected === index}
            aria-label={`${t("gallery")} ${index + 1}`}
            data-testid="gallery-thumb"
            onClick={() => setSelected(index)}
            className={
              selected === index
                ? "cursor-pointer overflow-hidden rounded-2xl shadow-chip ring-2 ring-saffron-500 ring-offset-2 ring-offset-cream-50"
                : "cursor-pointer overflow-hidden rounded-2xl opacity-75 transition hover:opacity-100"
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" width={96} height={96} className="size-24 object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}
