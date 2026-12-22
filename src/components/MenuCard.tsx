"use client";

import Image from "next/image";
import { AlertTriangle, Timer, UtensilsCrossed, Zap } from "lucide-react";
import { AvailabilityBadge } from "@/components/AvailabilityBadge";
import { CardCartControl } from "@/components/CardCartControl";
import { useLanguage } from "@/components/LanguageContext";
import { getItemAvailability } from "@/lib/availability";
import { formatPricePaise } from "@/lib/pricing";
import type { DietaryTag, MenuItem } from "@/types/canteen";

const DIETARY_META: Record<
  DietaryTag,
  { label: string; dot: string; border: string }
> = {
  veg: {
    label: "Veg",
    dot: "bg-emerald-600",
    border: "border-emerald-600",
  },
  vegan: {
    label: "Vegan",
    dot: "bg-teal-600",
    border: "border-teal-600",
  },
  non_veg: {
    label: "Non-Veg",
    dot: "bg-rose-600",
    border: "border-rose-600",
  },
};

export function MenuCard({
  item,
  quantity,
  onAdd,
  onDecrement,
}: {
  item: MenuItem;
  quantity: number;
  onAdd: () => void;
  onDecrement: () => void;
}) {
  const { t } = useLanguage();
  const availability = getItemAvailability(item);
  const soldOut = !availability.canOrder;
  const dietary = DIETARY_META[item.dietaryTag];
  const dietaryLabel =
    item.dietaryTag === "veg"
      ? t.home.dietVeg
      : item.dietaryTag === "vegan"
        ? t.home.dietVegan
        : t.home.dietNonVeg;
  const categoryLabel =
    t.categories.menuCategories[item.category] ?? item.category;
  const priceText = formatPricePaise(item.pricePaise);
  const priceBadgeText = item.priceLabel ?? priceText;

  return (
    <article
      className={`group flex flex-col justify-between overflow-hidden rounded-2xl border transition ${
        soldOut
          ? "border-slate-200 bg-slate-100/80 opacity-80"
          : quantity > 0
            ? "border-tiu-navy/50 bg-white shadow-md ring-1 ring-tiu-navy/15"
            : "border-slate-200 bg-white shadow-sm hover:border-slate-300 hover:shadow-md"
      }`}
    >
      <div>
        {/* Food Photo Header */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={`${item.name} — ${dietary.label} ${item.category} item${soldOut ? " (currently sold out)" : ""}`}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className={`object-cover transition duration-300 ${
                soldOut ? "grayscale" : "group-hover:scale-105"
              }`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-slate-200 text-slate-600">
              <UtensilsCrossed className="h-10 w-10" aria-hidden="true" />
            </div>
          )}

          {/* Top-left Quick-Grab & Availability Badges */}
          <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
            {item.isQuickGrab && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400/95 px-2.5 py-0.5 text-xs font-extrabold text-tiu-navy shadow-sm backdrop-blur-sm">
                <Zap className="h-3 w-3 fill-tiu-navy text-tiu-navy" aria-hidden="true" />
                {t.card.quickGrab}
              </span>
            )}
            <AvailabilityBadge item={item} compact />
          </div>

          {/* Top-right Prominent Price & In-Cart Pill */}
          <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
            <span
              aria-label={`Price ${priceBadgeText}`}
              className="rounded-xl bg-tiu-navy/95 px-3 py-1 text-sm font-extrabold text-white shadow-md backdrop-blur-sm"
            >
              {priceBadgeText}
            </span>
            {quantity > 0 && (
              <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-extrabold text-white shadow">
                {t.card.inCart(quantity)}
              </span>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="p-4 pb-0">
          <div className="flex items-center gap-1.5">
            <span
              title={dietaryLabel}
              aria-label={`${t.home.dietLabel} ${dietaryLabel}`}
              className={`inline-flex h-4 w-4 items-center justify-center rounded-sm border bg-white ${dietary.border}`}
            >
              <span className={`h-2 w-2 rounded-full ${dietary.dot}`} aria-hidden="true" />
            </span>
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              {categoryLabel}
            </span>
          </div>

          <h3 className="mt-2 text-base font-bold text-slate-900">
            {item.name}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-slate-700">
            {item.description}
          </p>

          {availability.isLimited && (
            <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
              <span>
                {t.card.hurryLeft(availability.remainingStock)}
              </span>
            </p>
          )}
        </div>
      </div>

      <div className="m-4 mt-4 flex items-end justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="space-y-0.5">
          <div className="text-base font-extrabold text-slate-900">
            {priceBadgeText}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 font-medium">
              <Timer className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
              ~{item.prepTimeMins} min
            </span>
            <span aria-hidden="true">•</span>
            <span
              className={
                soldOut
                  ? "font-bold text-rose-800"
                  : availability.isLimited
                    ? "font-semibold text-amber-800"
                    : "font-semibold text-emerald-800"
              }
            >
              {soldOut
                ? t.card.soldOut
                : `${availability.remainingStock} ${t.card.leftSuffix}`}
            </span>
          </div>
        </div>

        <CardCartControl
          item={item}
          quantity={quantity}
          onAdd={onAdd}
          onDecrement={onDecrement}
        />
      </div>
    </article>
  );
}
