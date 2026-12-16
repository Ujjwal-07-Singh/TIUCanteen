"use client";

import Link from "next/link";
import { Flame } from "lucide-react";
import Image from "next/image";
import { formatPricePaise } from "@/lib/pricing";
import type { MenuItem } from "@/types/canteen";

interface FeaturedCardProps {
  item: MenuItem;
  badge: string;
  badgeColor: string;
}

function FeaturedCard({ item, badge, badgeColor }: FeaturedCardProps) {
  const soldOut = !item.isAvailable || item.dailyStock <= 0;
  const priceText = item.priceLabel ?? formatPricePaise(item.pricePaise);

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
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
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
          {soldOut && (
            <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-extrabold text-white shadow-sm backdrop-blur-sm">
              Sold Out
            </span>
          )}
        </div>
      </div>

      <div className="p-4 pb-0">
        <div className="flex items-center gap-1.5 mb-2">
          <span className="text-[10px] font-semibold uppercase text-slate-500 tracking-wide">
            {item.category}
          </span>
        </div>
        <h3 className="text-base font-bold text-slate-900 mb-1 group-hover:text-tiu-blue transition-colors">
          {item.name}
        </h3>
        <p className="text-xs text-slate-600 line-clamp-2 mb-3">
          {item.description}
        </p>
        <div className="flex items-center justify-between">
          <div className="flex items-baseline gap-1">
            <span className="font-bold text-slate-900">{priceText}</span>
            <span className="text-xs text-slate-500">{item.prepTimeMins} min prep</span>
          </div>
          {!soldOut && (
            <Link
              href="/cart"
              className="flex min-h-[40px] items-center justify-center rounded-xl bg-tiu-navy px-3 text-xs font-bold text-white transition-colors hover:bg-tiu-blue"
            >
              Add
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function FeaturedItems({ menu }: { menu: MenuItem[] }) {
  const popular = menu.filter((m) => m.popular && m.isAvailable && m.dailyStock > 0);
  const quickGrab = menu.filter(
    (m) => m.isQuickGrab && m.isAvailable && m.dailyStock > 0
  );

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
