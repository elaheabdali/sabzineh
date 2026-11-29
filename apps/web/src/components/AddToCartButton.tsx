"use client";

import { useTranslations } from "next-intl";
import { Button } from "@sabzineh/ui";
import { useCartStore } from "@/stores/cart";
import { useToastStore } from "@/stores/toast";

interface AddToCartButtonProps {
  productId: string;
  qty?: number;
  disabled?: boolean;
  /** Product title, shown in the confirmation toast. */
  title?: string;
}

/** Adds `qty` units to the Zustand cart (persisted to localStorage) and confirms with a toast. */
export function AddToCartButton({ productId, qty = 1, disabled = false, title }: AddToCartButtonProps) {
  const t = useTranslations("product");
  const tc = useTranslations("cart");
  const add = useCartStore((state) => state.add);
  const showToast = useToastStore((state) => state.show);
  return (
    <Button
      size="sm"
      disabled={disabled}
      onClick={() => {
        add(productId, qty);
        showToast({
          title: title ? `${title} — ${tc("addedToCart")}` : tc("addedToCart"),
          href: "/cart",
          linkLabel: tc("viewCart"),
        });
      }}
      aria-label={disabled ? t("outOfStock") : `${t("addToCart")}`}
    >
      {disabled ? t("outOfStock") : t("addToCart")}
    </Button>
  );
}
