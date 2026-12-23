"use client";

import Image from "next/image";
import { AlertTriangle, Flame } from "lucide-react";
import { AvailabilityBadge } from "@/components/AvailabilityBadge";
import { CardCartControl } from "@/components/CardCartControl";
import { useCart } from "@/components/CartContext";
import { useLanguage } from "@/components/LanguageContext";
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
  const { t } = useLanguage();
  const availability = getItemAvailability(item);
  const soldOut = !availability.canOrder;
  const priceText = item.priceLabel ?? formatPricePaise(item.pricePaise);
  const quantity = cart.find((c) => c.menuItemId === item.id)?.quantity ?? 0;
  const categoryLabel =
    t.categories.menuCategories[item.category] ?? item.category;

  return (
    <article
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border transition-all duration-300 ${
        soldOut
          ? "border-slate-200 bg-slate-100/80 opacity-75"
          : quantity > 0
            ? "border-tiu-navy/50 bg-white shadow-md ring-1 ring-tiu-navy/15"
            : "border-slate-200 bg-white shadow-sm hover:border-tiu-blue/30 hover:shadow-md hover:-translate-y-1"
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        {item.imageUrl ? (
          <Image
            src={item.imageUrl}
            alt={`${item.name} — ${item.category} featured item${soldOut ? " (currently sold out)" : ""}`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className={`object-cover transition-transform duration-500 group-hover:scale-105 ${
              soldOut ? "grayscale" : ""
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-slate-200 text-slate-600">
            <Flame className="h-10 w-10" aria-hidden="true" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full bg-tiu-navy/95 px-2.5 py-0.5 text-xs font-extrabold text-white shadow-sm backdrop-blur-sm ${badgeColor}`}
          >
            {badge}
          </span>
          {item.isQuickGrab && (
            <span className="rounded-full bg-tiu-saffron/95 px-2.5 py-0.5 text-xs font-black text-tiu-navy shadow-sm backdrop-blur-sm">
              {t.featured.quickGrab}
            </span>
          )}
          <AvailabilityBadge item={item} compact />
        </div>
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          <span
            aria-label={`Price ${priceText}`}
            className="rounded-xl bg-tiu-navy/95 px-2.5 py-1 text-xs font-extrabold text-white shadow-md backdrop-blur-sm"
          >
            {priceText}
          </span>
          {quantity > 0 && (
            <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-extrabold text-white shadow">
              {quantity} {t.featured.inCart}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-xs font-semibold uppercase text-slate-600 tracking-wide">
              {categoryLabel}
            </span>
            <AvailabilityBadge item={item} showStockCount compact />
          </div>
          <h3 className="text-base font-bold text-slate-900 mb-1 group-hover:text-tiu-blue transition-colors">
            {item.name}
          </h3>
          <p className="text-sm text-slate-700 line-clamp-2 mb-3">
            {item.description}
          </p>
          {availability.isLimited && (
            <p className="mb-2.5 inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
              <AlertTriangle className="h-3 w-3 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{t.featured.limitedStockLeft(availability.remainingStock)}</span>
            </p>
          )}
        </div>
        <div className="mt-2 flex items-end justify-between gap-2 border-t border-slate-100 pt-3">
          <div>
            <div className="font-extrabold text-slate-900">{priceText}</div>
            <div className="text-xs text-slate-600">
              {t.featured.minPrep(item.prepTimeMins)}
            </div>
          </div>
          <CardCartControl
            item={item}
            quantity={quantity}
            onAdd={() => addItem(item)}
            onDecrement={() => decrementItem(item.id)}
            compact
          />
        </div>
      </div>
    </article>
  );
}

export function FeaturedItems({ menu }: { menu: MenuItem[] }) {
  const { t } = useLanguage();
  const popular = menu.filter((m) => m.popular);
  const quickGrab = menu.filter((m) => m.isQuickGrab && !m.popular);

  return (
    <section className="py-16 px-6 sm:px-8 lg:px-12">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-10">
          <div>
            <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl mb-2">
              {t.featured.heading}
            </h2>
            <p className="text-slate-600">
              {t.featured.subtitle}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {popular.map((item) => (
            <FeaturedCard
              key={item.id}
              item={item}
              badge={t.featured.popularBadge}
              badgeColor="text-tiu-saffron"
            />
          ))}
          {quickGrab.slice(0, 4).map((item) => (
            <FeaturedCard
              key={`quick-${item.id}`}
              item={item}
              badge={t.featured.expressBadge}
              badgeColor="text-amber-300"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
