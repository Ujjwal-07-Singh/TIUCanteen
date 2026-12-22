"use client";

import { useMemo, useState } from "react";
import { IndianRupee, Wallet } from "lucide-react";
import { useCart } from "@/components/CartContext";
import { useLanguage } from "@/components/LanguageContext";
import { MenuCard } from "@/components/MenuCard";
import { filterMenuItems } from "@/lib/menu-filter";
import type { MenuItem, MenuSection } from "@/types/canteen";

export const DEFAULT_BUDGET_LIMITS = [30, 50, 100] as const;

type AffordableTypeFilter = "ALL" | "food" | "beverage" | "quick_grab";

/**
 * Homepage section surfacing real menu items under configurable rupee caps,
 * automatically synced with live menu price and availability updates.
 */
export function BudgetFriendlyMeals({
  menu,
  priceLimits = DEFAULT_BUDGET_LIMITS,
}: {
  menu: MenuItem[];
  priceLimits?: readonly number[];
}) {
  const { cart, addItem, decrementItem } = useCart();
  const { t } = useLanguage();
  const [maxPriceRupees, setMaxPriceRupees] = useState<number>(
    priceLimits[priceLimits.length - 1] ?? 100
  );
  const [typeFilter, setTypeFilter] = useState<AffordableTypeFilter>("ALL");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const quantityById = useMemo(
    () => new Map(cart.map((c) => [c.menuItemId, c.quantity])),
    [cart]
  );

  const countsByLimit = useMemo(
    () =>
      priceLimits.map((limit) => ({
        limit,
        count: filterMenuItems(menu, {
          maxPriceRupees: limit,
          availableOnly: inStockOnly,
        }).length,
      })),
    [menu, priceLimits, inStockOnly]
  );

  const budgetItems = useMemo(() => {
    const section: MenuSection | "ALL" =
      typeFilter === "food" || typeFilter === "beverage" ? typeFilter : "ALL";
    return filterMenuItems(menu, {
      maxPriceRupees,
      section,
      quickGrabOnly: typeFilter === "quick_grab",
      availableOnly: inStockOnly,
      sortBy: "price_asc",
    });
  }, [menu, maxPriceRupees, typeFilter, inStockOnly]);

  const visibleItems = showAll ? budgetItems : budgetItems.slice(0, 6);

  return (
    <section
      id="budget-meals"
      aria-label={t.budget.heading}
      className="bg-emerald-50/50 py-10 px-6 sm:px-8 lg:px-12 border-y border-emerald-100"
    >
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-900">
              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
              {t.budget.badge}
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {t.budget.heading}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {t.budget.subtitle(maxPriceRupees)}
            </p>
          </div>

          {/* Configurable Price Limit Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {countsByLimit.map(({ limit, count }) => {
              const active = maxPriceRupees === limit;
              return (
                <button
                  key={limit}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setMaxPriceRupees(limit);
                    setShowAll(false);
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition ${
                    active
                      ? "bg-tiu-navy text-white shadow-sm ring-2 ring-tiu-navy/20"
                      : "border border-emerald-200 bg-white text-slate-800 hover:border-emerald-400"
                  }`}
                >
                  <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.budget.underLimit(limit)}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-xs ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-emerald-100 text-emerald-900"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Simple Affordable Option Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label={t.budget.heading}
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                { id: "ALL", label: t.budget.allAffordable },
                { id: "food", label: t.budget.mealsSnacks },
                { id: "quick_grab", label: t.budget.quickGrab },
                { id: "beverage", label: t.budget.drinksTea },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={typeFilter === tab.id}
                onClick={() => {
                  setTypeFilter(tab.id);
                  setShowAll(false);
                }}
                className={`min-h-[44px] rounded-full px-3.5 text-xs font-bold transition ${
                  typeFilter === tab.id
                    ? "bg-emerald-700 text-white shadow-sm"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-pressed={inStockOnly}
            onClick={() => setInStockOnly((v) => !v)}
            className={`min-h-[44px] rounded-full px-3.5 text-xs font-bold transition ${
              inStockOnly
                ? "bg-tiu-navy text-white"
                : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            {t.budget.availableNowOnly}
          </button>
        </div>

        {visibleItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-emerald-300 bg-white p-8 text-center text-sm text-slate-600">
            {t.budget.noMatch(maxPriceRupees)}{" "}
            <button
              type="button"
              onClick={() => {
                setMaxPriceRupees(priceLimits[priceLimits.length - 1] ?? 100);
                setTypeFilter("ALL");
                setInStockOnly(false);
              }}
              className="ml-1 font-bold text-tiu-blue underline"
            >
              {t.budget.showAllUnder(priceLimits[priceLimits.length - 1] ?? 100)}
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleItems.map((item) => (
                <MenuCard
                  key={item.id}
                  item={item}
                  quantity={quantityById.get(item.id) ?? 0}
                  onAdd={() => addItem(item)}
                  onDecrement={() => decrementItem(item.id)}
                />
              ))}
            </div>

            {budgetItems.length > 6 && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="min-h-[44px] rounded-xl border border-emerald-300 bg-white px-5 text-xs font-extrabold text-emerald-900 shadow-sm transition hover:bg-emerald-100"
                >
                  {showAll
                    ? t.budget.showFewer
                    : t.budget.viewAllUnder(budgetItems.length, maxPriceRupees)}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
