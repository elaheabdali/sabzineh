"use client";

import { useState } from "react";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { cn } from "../cn";

export interface MegaMenuNode {
  id: string;
  slug: string;
  nameFa: string;
  nameEn: string;
  children?: MegaMenuNode[];
}

export interface MegaMenuProps {
  tree: MegaMenuNode[];
  /** Locale for the label language. */
  locale: "fa" | "en";
  /** Builds the href for a category node. */
  hrefFor: (node: MegaMenuNode) => string;
  onNavigate?: () => void;
}

/**
 * Mega menu fed by the 3-level category tree.
 * Desktop: a single nowrap row; hover/focus opens a compact panel
 * whose columns hug their content (auto-fit, tight gaps) with a
 * soft fade-up. Mobile: accordion with an animated expand.
 */
export function MegaMenu({ tree, locale, hrefFor, onNavigate }: MegaMenuProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState<Record<string, boolean>>({});

  const label = (node: MegaMenuNode) => (locale === "fa" ? node.nameFa : node.nameEn);

  return (
    <nav aria-label="Categories" className="w-full">
      {/* Desktop */}
      <ul
        className="hidden items-center gap-0.5 lg:flex"
        onMouseLeave={() => setOpenId(null)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpenId(null);
        }}
      >
        {tree.map((top) => {
          const kids = top.children ?? [];
          const open = openId === top.id;
          return (
            <li key={top.id} className="relative" onMouseEnter={() => setOpenId(top.id)}>
              <a
                href={hrefFor(top)}
                aria-expanded={kids.length ? open : undefined}
                onClick={onNavigate}
                onFocus={() => setOpenId(top.id)}
                className={cn(
                  "flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium text-ink-900 transition-colors duration-200 hover:bg-cream-100",
                  open && "bg-cream-100 text-leaf-800",
                )}
              >
                {label(top)}
                {kids.length ? (
                  <ChevronDown
                    className={cn("size-3.5 text-ink-500 transition-transform duration-300", open && "rotate-180")}
                    aria-hidden="true"
                  />
                ) : null}
              </a>
              {open && kids.length ? (
                <div className="absolute start-0 top-full z-50 max-w-[calc(100vw-2rem)] pt-2">
                  <div className="animate-fade-up rounded-3xl border border-cream-200 bg-white p-5 shadow-lift">
                    <div
                      className="grid gap-x-8 gap-y-5"
                      style={{
                        gridTemplateColumns: `repeat(${Math.min(Math.max(kids.length, 1), 4)}, minmax(8.5rem, auto))`,
                      }}
                    >
                      {kids.map((level2) => (
                        <div key={level2.id} className="min-w-0">
                          <a
                            href={hrefFor(level2)}
                            onClick={onNavigate}
                            className="mb-1.5 block whitespace-nowrap text-sm font-bold text-leaf-700 transition-colors hover:text-leaf-800"
                          >
                            {label(level2)}
                          </a>
                          <ul className="flex flex-col gap-1">
                            {(level2.children ?? []).map((level3) => (
                              <li key={level3.id}>
                                <a
                                  href={hrefFor(level3)}
                                  onClick={onNavigate}
                                  className="block whitespace-nowrap py-0.5 text-[13px] text-ink-600 transition-colors hover:text-leaf-700"
                                >
                                  {label(level3)}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {/* Mobile accordion */}
      <ul className="flex flex-col lg:hidden">
        {tree.map((top) => {
          const expanded = mobileOpen[top.id] ?? false;
          return (
            <li key={top.id} className="border-b border-cream-100">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setMobileOpen((prev) => ({ ...prev, [top.id]: !prev[top.id] }))}
                className="flex w-full cursor-pointer items-center justify-between px-2 py-3 text-start text-sm font-medium text-ink-900"
              >
                {label(top)}
                <ChevronLeft
                  className={cn("size-4 text-ink-500 transition-transform duration-300", expanded && "-rotate-90")}
                  aria-hidden="true"
                />
              </button>
              <div
                className={cn(
                  "grid transition-[grid-template-rows] duration-300 ease-out",
                  expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                )}
              >
                <div className="overflow-hidden">
                  <ul className="flex flex-col gap-1 pb-3 ps-4">
                    {(top.children ?? []).map((level2) => (
                      <li key={level2.id}>
                        <a
                          href={hrefFor(level2)}
                          onClick={onNavigate}
                          className="block py-1 text-sm font-semibold text-leaf-700"
                        >
                          {label(level2)}
                        </a>
                        <ul className="flex flex-col gap-1 ps-3">
                          {(level2.children ?? []).map((level3) => (
                            <li key={level3.id}>
                              <a
                                href={hrefFor(level3)}
                                onClick={onNavigate}
                                className="block py-1 text-sm text-ink-600"
                              >
                                {label(level3)}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
