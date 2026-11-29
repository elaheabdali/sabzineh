"use client";

import { useState, useSyncExternalStore } from "react";
import { Globe, Menu, ShoppingBasket, X } from "lucide-react";
import { MegaMenu, type MegaMenuNode } from "@sabzineh/ui";
import { Link, usePathname } from "@/i18n/navigation";
import { useCartStore } from "@/stores/cart";
import { HeaderSearch } from "./SearchForm";
import { NotificationsBell } from "./NotificationsBell";
import type { Locale } from "@/i18n/routing";
import type { SessionUser } from "@sabzineh/types";
import { logoutAction } from "@/server/auth/actions";
import { useTranslations } from "next-intl";

interface HeaderProps {
  locale: Locale;
  categoryTree: MegaMenuNode[];
  sessionUser: SessionUser | null;
}

/** Leaf logo mark: a sprout in a deep-leaf squircle. */
function LogoMark() {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-leaf-700 shadow-chip transition-transform duration-300 group-hover:rotate-6">
      <svg viewBox="0 0 24 24" className="size-6 text-cream-50" fill="none" aria-hidden="true">
        <path
          d="M12 21v-8"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M12 13c0-3.5-2.6-5.5-6.5-5.5 0 4 2 6.5 5.5 6.5"
          fill="currentColor"
          opacity="0.95"
        />
        <path
          d="M12 10.5c0-3 2.2-4.7 5.5-4.7 0 3.4-1.7 5.5-4.7 5.5"
          fill="currentColor"
          opacity="0.7"
        />
      </svg>
    </span>
  );
}

/**
 * Site header: brand + logo, search and actions on the first row;
 * the category mega menu gets its own row on desktop so labels
 * never wrap. Mobile collapses to brand/actions + search + drawer.
 */
export function Header({ locale, categoryTree, sessionUser }: HeaderProps) {
  const t = useTranslations("nav");
  const [mobileOpen, setMobileOpen] = useState(false);
  const count = useCartStore((state) => state.count());
  const pathname = usePathname();

  // Cart count lives in localStorage: render it only on the client to
  // avoid a server/client hydration mismatch (no setState-in-effect).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const otherLocale: Locale = locale === "fa" ? "en" : "fa";

  return (
    <header className="sticky top-0 z-40 border-b border-cream-200 bg-cream-50/95 shadow-[0_10px_36px_-20px_rgb(28_61_26/0.35)] backdrop-blur">
      <div className="mx-auto w-full max-w-7xl px-4">
        <div className="flex flex-wrap items-center gap-3 py-3">
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="cursor-pointer rounded-xl p-2 transition-colors hover:bg-cream-100 lg:hidden"
          >
            {mobileOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
          <Link href="/" className="group flex items-center gap-2.5" aria-label={locale === "fa" ? "سبزینه" : "Sabzineh"}>
            <LogoMark />
            <span className="text-xl font-black tracking-tight text-leaf-800">
              {locale === "fa" ? "سبزینه" : "Sabzineh"}
            </span>
          </Link>
          <div className="order-3 w-full md:order-2 md:mx-auto md:w-auto md:max-w-xl md:flex-1 md:px-4">
            <HeaderSearch />
          </div>
          <div className="order-2 ms-auto flex items-center gap-1.5 md:order-3 md:ms-0">
            {sessionUser ? <NotificationsBell locale={locale} /> : null}
            {sessionUser ? (
              <>
                <span className="hidden text-sm font-medium text-ink-900 md:block" data-testid="header-user">
                  {sessionUser.name}
                </span>
                <Link
                  href={
                    sessionUser.role === "ADMIN"
                      ? "/admin/dashboard"
                      : sessionUser.role === "VENDOR"
                        ? "/vendor/dashboard"
                        : "/account/orders"
                  }
                  className="hidden rounded-full px-3 py-2 text-sm font-medium text-ink-900 transition-colors hover:bg-cream-100 sm:block"
                >
                  {sessionUser.role === "ADMIN"
                    ? t("adminPanel")
                    : sessionUser.role === "VENDOR"
                      ? t("vendorPanel")
                      : t("orders")}
                </Link>
                <form action={logoutAction}>
                  <button
                    type="submit"
                    data-testid="logout-button"
                    className="cursor-pointer rounded-full px-3 py-2 text-sm font-medium text-ink-900 transition-colors hover:bg-cream-100"
                  >
                    {t("logout")}
                  </button>
                </form>
              </>
            ) : (
              <Link
                href="/auth/login"
                data-testid="login-link"
                className="rounded-full px-3 py-2 text-sm font-medium text-ink-900 transition-colors hover:bg-cream-100"
              >
                {t("login")}
              </Link>
            )}
            <Link
              href={pathname}
              locale={otherLocale}
              aria-label={otherLocale === "fa" ? "فارسی" : "English"}
              className="flex items-center gap-1.5 rounded-full border border-cream-200 bg-white px-3 py-2 text-sm font-medium text-ink-900 shadow-chip transition-all hover:bg-cream-100"
            >
              <Globe className="size-4 text-leaf-700" aria-hidden="true" />
              {otherLocale === "fa" ? "فارسی" : "English"}
            </Link>
            <Link
              href="/cart"
              aria-label={t("cart")}
              className="relative rounded-full bg-white p-2.5 shadow-chip transition-all hover:bg-cream-100"
            >
              <ShoppingBasket className="size-5 text-leaf-800" aria-hidden="true" />
              {mounted && count > 0 ? (
                <span
                  key={count}
                  className="animate-scale-in absolute -end-1 -top-1 flex size-5 items-center justify-center rounded-full bg-clay-500 text-[11px] font-bold text-white"
                >
                  {count.toLocaleString(locale === "fa" ? "fa-IR" : "en-US")}
                </span>
              ) : null}
            </Link>
          </div>
        </div>
        <div className="hidden border-t border-cream-200/70 py-1.5 lg:block">
          <MegaMenu
            tree={categoryTree}
            locale={locale}
            hrefFor={(node) => `/${locale}/category/${node.slug}`}
          />
        </div>
      </div>
      {mobileOpen ? (
        <div className="animate-fade-up border-t border-cream-200 bg-cream-50 px-4 py-2 lg:hidden">
          <MegaMenu
            tree={categoryTree}
            locale={locale}
            hrefFor={(node) => `/${locale}/category/${node.slug}`}
            onNavigate={() => setMobileOpen(false)}
          />
        </div>
      ) : null}
    </header>
  );
}
