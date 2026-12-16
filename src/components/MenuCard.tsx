"use client";

import Image from "next/image";
import { AlertTriangle, Minus, Plus, Timer, UtensilsCrossed, Zap } from "lucide-react";
import { AvailabilityBadge } from "@/components/AvailabilityBadge";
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
  const availability = getItemAvailability(item);
  const soldOut = !availability.canOrder;
  const dietary = DIETARY_META[item.dietaryTag];
  const priceText = formatPricePaise(item.pricePaise);
  const priceBadgeText = item.priceLabel ?? priceText;

  return (
    <article
      className={`flex flex-col justify-between overflow-hidden rounded-2xl border transition ${
        soldOut
          ? "border-slate-200 bg-slate-100/80 opacity-80"
          : "border-slate-200 bg-white shadow-sm hover:border-slate-300 hover:shadow-md"
      }`}
    >
      <div>
        {/* Food Photo Header */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={item.name}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className={`object-cover transition duration-300 ${
                soldOut ? "grayscale" : "group-hover:scale-105"
              }`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-slate-200 text-slate-400">
              <UtensilsCrossed className="h-10 w-10" />
            </div>
          )}

          {/* Top-left Quick-Grab & Availability Badges */}
          <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
            {item.isQuickGrab && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400/95 px-2.5 py-0.5 text-[11px] font-extrabold text-tiu-navy shadow-sm backdrop-blur-sm">
                <Zap className="h-3 w-3 fill-tiu-navy text-tiu-navy" />
                Quick-Grab
              </span>
            )}
            <AvailabilityBadge item={item} compact />
          </div>

          {/* Top-right Prominent Price Tag */}
          <span
            aria-label={`Price ${priceBadgeText}`}
            className="absolute right-3 top-3 rounded-xl bg-tiu-navy/95 px-3 py-1 text-sm font-extrabold text-white shadow-md backdrop-blur-sm"
          >
            {priceBadgeText}
          </span>
        </div>

        {/* Details */}
        <div className="p-4 pb-0">
          <div className="flex items-center gap-1.5">
            <span
              title={dietary.label}
              className={`inline-flex h-4 w-4 items-center justify-center rounded-sm border bg-white ${dietary.border}`}
            >
              <span className={`h-2 w-2 rounded-full ${dietary.dot}`} />
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {item.category}
            </span>
          </div>

          <h3 className="mt-2 text-base font-bold text-slate-900">
            {item.name}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {item.description}
          </p>

          {availability.isLimited && (
            <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
              <span>
                Hurry — only {availability.remainingStock} left for today
              </span>
            </p>
          )}
        </div>
      </div>

      <div className="m-4 mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 font-medium">
            <Timer className="h-3.5 w-3.5 text-slate-400" />
            ~{item.prepTimeMins} min
          </span>
          <span>•</span>
          <span
            className={
              soldOut
                ? "font-bold text-rose-700"
                : availability.isLimited
                  ? "font-semibold text-amber-700"
                  : "font-medium text-emerald-700"
            }
          >
            {soldOut ? "Sold Out" : `${availability.remainingStock} left`}
          </span>
        </div>

        {soldOut ? (
          <button
            type="button"
            disabled
            className="min-h-[44px] cursor-not-allowed rounded-xl bg-slate-200 px-4 text-xs font-bold text-slate-500"
          >
            Sold Out
          </button>
        ) : quantity > 0 ? (
          <div className="inline-flex min-h-[44px] items-center rounded-xl border border-tiu-navy bg-tiu-navy/5">
            <button
              type="button"
              aria-label={`Decrease quantity of ${item.name}`}
              onClick={onDecrement}
              className="flex h-[44px] w-[40px] items-center justify-center rounded-l-xl text-tiu-navy hover:bg-tiu-navy/10"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-[28px] text-center text-sm font-extrabold text-tiu-navy">
              {quantity}
            </span>
            <button
              type="button"
              aria-label={`Increase quantity of ${item.name}`}
              disabled={quantity >= item.dailyStock}
              onClick={onAdd}
              className="flex h-[44px] w-[40px] items-center justify-center rounded-r-xl text-tiu-navy hover:bg-tiu-navy/10 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-tiu-saffron px-4 text-xs font-extrabold text-tiu-navy shadow-sm transition hover:bg-amber-400 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Add {priceText}
          </button>
        )}
      </div>
    </article>
  );
}
