"use client";

import Image from "next/image";
import { AlertTriangle, Flame, Minus, Plus } from "lucide-react";
import { AvailabilityBadge } from "@/components/AvailabilityBadge";
import { useCart } from "@/components/CartContext";
import { getItemAvailability } from "@/lib/availability";
import { formatPricePaise } from "@/lib/pricing";
import type { MenuItem } from "@/types/canteen";

interface FeaturedCardProps {
  item: MenuItem;
  badge: string;
  badgeColor: string;
}

function FeaturedCard({ item, badge, badgeColor }: FeaturedCardProps) {
  const { cart, addItem, decrementItem } = useCart();
  const availability = getItemAvailability(item);
  const soldOut = !availability.canOrder;
  const priceText = item.priceLabel ?? formatPricePaise(item.pricePaise);
  const quantity = cart.find((c) => c.menuItemId === item.id)?.quantity ?? 0;

  return (
    <article
      className={`group relative overflow-hidden rounded-2xl border transition-all duration-300 ${
        soldOut
          ? "border-slate-200 bg-slate-100/80 opacity-70"
          : "border-slate-200 bg-white shadow-sm hover:border-tiu-blue/30 hover:shadow-md hover:-translate-y-1"
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        {item.imageUrl ? (
          <Image
            src={item.imageUrl}
            alt={item.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className={`object-cover transition-transform duration-500 group-hover:scale-105 ${
              soldOut ? "grayscale" : ""
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-slate-200 text-slate-400">
            <Flame className="h-10 w-10" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full bg-tiu-navy/95 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-sm backdrop-blur-sm ${badgeColor}`}
          >
            {badge}
          </span>
          {item.isQuickGrab && (
            <span className="rounded-full bg-tiu-saffron/95 px-2 py-0.5 text-[10px] font-black text-tiu-navy shadow-sm backdrop-blur-sm">
              ⚡ Quick-Grab
            </span>
          )}
          <AvailabilityBadge item={item} compact />
        </div>
      </div>

      <div className="p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-[10px] font-semibold uppercase text-slate-500 tracking-wide">
            {item.category}
          </span>
          <AvailabilityBadge item={item} showStockCount compact />
        </div>
        <h3 className="text-base font-bold text-slate-900 mb-1 group-hover:text-tiu-blue transition-colors">
          {item.name}
        </h3>
        <p className="text-xs text-slate-600 line-clamp-2 mb-3">
          {item.description}
        </p>
        {availability.isLimited && (
          <p className="mb-2.5 inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
            <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" aria-hidden="true" />
            <span>Limited Stock — only {availability.remainingStock} left</span>
          </p>
        )}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1">
            <span className="font-bold text-slate-900">{priceText}</span>
            <span className="text-xs text-slate-500">{item.prepTimeMins} min prep</span>
          </div>
          {soldOut ? (
            <button
              type="button"
              disabled
              className="flex min-h-[40px] cursor-not-allowed items-center justify-center rounded-xl bg-slate-200 px-3 text-xs font-bold text-slate-500"
            >
              Sold Out
            </button>
          ) : quantity > 0 ? (
            <div className="inline-flex min-h-[40px] items-center rounded-xl border border-tiu-navy bg-tiu-navy/5">
              <button
                type="button"
                aria-label={`Decrease quantity of ${item.name}`}
                onClick={() => decrementItem(item.id)}
                className="flex h-[40px] w-[34px] items-center justify-center rounded-l-xl text-tiu-navy hover:bg-tiu-navy/10"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[22px] text-center text-xs font-extrabold text-tiu-navy">
                {quantity}
              </span>
              <button
                type="button"
                aria-label={`Increase quantity of ${item.name}`}
                disabled={quantity >= item.dailyStock}
                onClick={() => addItem(item)}
                className="flex h-[40px] w-[34px] items-center justify-center rounded-r-xl text-tiu-navy hover:bg-tiu-navy/10 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => addItem(item)}
              className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-tiu-navy px-3 text-xs font-bold text-white transition-colors hover:bg-tiu-blue"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function FeaturedItems({ menu }: { menu: MenuItem[] }) {
  const popular = menu.filter((m) => m.popular);
  const quickGrab = menu.filter((m) => m.isQuickGrab);

  return (
    <section className="py-16 px-6 sm:px-8 lg:px-12">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-10">
          <div>
            <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl mb-2">
              Popular &amp; Express Picks
            </h2>
            <p className="text-slate-600">
              Student favorites and 1–2 minute quick-grab items for tight breaks.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {popular.map((item) => (
            <FeaturedCard
              key={item.id}
              item={item}
              badge="Popular"
              badgeColor="text-tiu-saffron"
            />
          ))}
          {quickGrab.slice(0, 4).map((item) => (
            <FeaturedCard
              key={`quick-${item.id}`}
              item={item}
              badge="Express"
              badgeColor="text-amber-600"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
