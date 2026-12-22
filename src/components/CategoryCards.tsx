"use client";

import Image from "next/image";
import {
  CheckCircle2,
  Coffee,
  Cookie,
  Flame,
  IceCreamCone,
  LayoutGrid,
  Sandwich,
  Soup,
  Utensils,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import type { BrowseCategoryId, BrowseCategoryMeta } from "@/lib/menu-filter";

const CATEGORY_ICONS: Record<BrowseCategoryId, typeof LayoutGrid> = {
  ALL: LayoutGrid,
  fast_food: Flame,
  chinese: Soup,
  snacks: Cookie,
  sandwiches: Sandwich,
  beverages: Coffee,
  meals: Utensils,
  desserts: IceCreamCone,
};

export interface CategoryCardItem extends BrowseCategoryMeta {
  count: number;
}

export function CategoryCards({
  categories,
  selectedCategory,
  onSelect,
}: {
  categories: CategoryCardItem[];
  selectedCategory: BrowseCategoryId;
  onSelect: (categoryId: BrowseCategoryId) => void;
}) {
  const { t } = useLanguage();

  return (
    <section aria-label={t.categories.heading} className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
            {t.categories.heading}
          </h2>
          <p className="text-sm text-slate-600">
            {t.categories.subtitle}
          </p>
        </div>

        {selectedCategory !== "ALL" && (
          <button
            type="button"
            onClick={() => onSelect("ALL")}
            className="min-h-[44px] rounded-lg bg-slate-100 px-3 text-xs font-bold text-tiu-blue hover:bg-slate-200"
          >
            {t.categories.resetAll}
          </button>
        )}
      </div>

      <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-1 pb-2 pt-1 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 sm:py-0 lg:grid-cols-8">
        {categories.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.id];
          const isActive = selectedCategory === cat.id;
          const localizedLabel =
            t.categories.browseLabels[cat.id] ?? cat.label;

          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelect(cat.id)}
              className={`group relative flex min-w-[132px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border text-left transition sm:min-w-0 ${
                isActive
                  ? "border-tiu-navy bg-tiu-navy text-white shadow-md ring-2 ring-tiu-navy ring-offset-1"
                  : "border-slate-200 bg-white text-slate-900 shadow-sm hover:border-tiu-blue hover:shadow"
              }`}
            >
              {/* Category Image Header */}
              <div className="relative h-20 w-full overflow-hidden bg-slate-100 sm:h-20">
                <Image
                  src={cat.imageUrl}
                  alt={localizedLabel}
                  fill
                  sizes="(max-width: 640px) 140px, 160px"
                  className="object-cover transition duration-300 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 ${
                    isActive
                      ? "bg-gradient-to-t from-tiu-navy/85 via-tiu-navy/25 to-transparent"
                      : "bg-gradient-to-t from-slate-950/60 via-slate-950/15 to-transparent"
                  }`}
                />

                {/* Icon Badge */}
                <span
                  aria-hidden="true"
                  className={`absolute left-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-lg shadow-sm ${
                    isActive
                      ? "bg-tiu-saffron text-tiu-navy"
                      : "bg-white/90 text-tiu-navy backdrop-blur-sm"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>

                {isActive && (
                  <CheckCircle2
                    aria-hidden="true"
                    className="absolute right-2 top-2 h-4 w-4 text-tiu-saffron drop-shadow"
                  />
                )}
              </div>

              {/* Label & Count */}
              <div className="flex flex-1 flex-col justify-between p-2.5">
                <div className="text-xs font-extrabold leading-tight">
                  {localizedLabel}
                </div>
                <div
                  className={`mt-1 text-xs font-semibold ${
                    isActive ? "text-slate-100" : "text-slate-600"
                  }`}
                >
                  {cat.count}{" "}
                  {cat.count === 1 ? t.home.itemSingular : t.home.itemPlural}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
