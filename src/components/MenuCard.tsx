"use client";

import { Minus, Plus, Timer, Zap } from "lucide-react";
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
  const soldOut = !item.isAvailable || item.dailyStock <= 0;
  const dietary = DIETARY_META[item.dietaryTag];
  const priceText = formatPricePaise(item.pricePaise);

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
        soldOut
          ? "border-slate-200 bg-slate-100/80 opacity-75"
          : "border-slate-200 bg-white shadow-sm hover:border-slate-300"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              title={dietary.label}
              className={`inline-flex h-4 w-4 items-center justify-center rounded-sm border ${dietary.border}`}
            >
              <span className={`h-2 w-2 rounded-full ${dietary.dot}`} />
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {item.category}
            </span>
            {item.isQuickGrab && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                <Zap className="h-3 w-3 fill-amber-500 text-amber-600" />
                Quick-Grab
              </span>
            )}
          </div>

          {/* Clear, prominent price tag */}
          <span
            aria-label={`Price ${priceText}`}
            className="shrink-0 rounded-lg bg-tiu-navy px-2.5 py-1 text-sm font-extrabold text-white shadow-sm"
          >
            {priceText}
          </span>
        </div>

        <h3 className="mt-2.5 text-base font-bold text-slate-900">
          {item.name}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          {item.description}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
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
                : item.dailyStock <= 5
                  ? "font-semibold text-amber-700"
                  : ""
            }
          >
            {soldOut ? "Sold Out" : `${item.dailyStock} left`}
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
