"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lock,
  RotateCcw,
  Search,
  SearchX,
  SlidersHorizontal,
  Ticket,
  X,
} from "lucide-react";
import { useCart } from "@/components/CartContext";
import { CategoryCards } from "@/components/CategoryCards";
import { CrowdMeter } from "@/components/CrowdMeter";
import { useLanguage } from "@/components/LanguageContext";
import { MenuCard } from "@/components/MenuCard";
import {
  filterMenuItems,
  PRICE_RANGE_PRESETS,
  summarizeBrowseCategories,
  type BrowseCategoryId,
  type MenuSortOption,
} from "@/lib/menu-filter";
import { formatPricePaise } from "@/lib/pricing";
import { useCanteenStream } from "@/lib/useCanteenStream";
import { HeroSection } from "@/components/HeroSection";
import { HowItWorks } from "@/components/HowItWorks";
import { FeaturedItems } from "@/components/FeaturedItems";
import { BudgetFriendlyMeals } from "@/components/BudgetFriendlyMeals";
import { AnnouncementsBar } from "@/components/AnnouncementsBar";
import type { CanteenOverview, DietaryTag } from "@/types/canteen";

type DietaryFilter = "ALL" | DietaryTag;
const QUICK_SEARCH_KEYWORDS = [
  "Maggi",
  "Biryani",
  "Roll",
  "Fish",
  "Paneer",
  "Chai",
  "Dessert",
] as const;

export function StudentHomeClient({
  initialOverview,
}: {
  initialOverview: CanteenOverview;
}) {
  const { t } = useLanguage();
  const { data } = useCanteenStream(initialOverview);
  const overview = data ?? initialOverview;

  const {
    cart,
    totalItems,
    totalPaise,
    isAllQuickGrab,
    recentOrders,
    addItem,
    decrementItem,
    replaceCartWithOrder,
    reconcileRecentOrders,
  } = useCart();

  useEffect(() => {
    if (data?.orders) {
      reconcileRecentOrders(data.orders);
    }
  }, [data?.orders, reconcileRecentOrders]);

  const [search, setSearch] = useState("");
  const [browseCategory, setBrowseCategory] = useState<BrowseCategoryId>("ALL");
  const [quickGrabOnly, setQuickGrabOnly] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [dietary, setDietary] = useState<DietaryFilter>("ALL");
  const [minPriceInput, setMinPriceInput] = useState("");
  const [maxPriceInput, setMaxPriceInput] = useState("");
  const [sortBy, setSortBy] = useState<MenuSortOption>("popular");
  const [reorderError, setReorderError] = useState<string | null>(null);

  const parsedMinPrice =
    minPriceInput.trim() === "" ? undefined : Number(minPriceInput);
  const parsedMaxPrice =
    maxPriceInput.trim() === "" ? undefined : Number(maxPriceInput);
  const isInvalidPriceRange =
    typeof parsedMinPrice === "number" &&
    typeof parsedMaxPrice === "number" &&
    Number.isFinite(parsedMinPrice) &&
    Number.isFinite(parsedMaxPrice) &&
    parsedMinPrice > parsedMaxPrice;

  const hasActiveFilters =
    search.trim() !== "" ||
    browseCategory !== "ALL" ||
    quickGrabOnly ||
    availableOnly ||
    dietary !== "ALL" ||
    minPriceInput.trim() !== "" ||
    maxPriceInput.trim() !== "" ||
    sortBy !== "popular";

  function clearAllFilters() {
    setSearch("");
    setBrowseCategory("ALL");
    setQuickGrabOnly(false);
    setAvailableOnly(false);
    setDietary("ALL");
    setMinPriceInput("");
    setMaxPriceInput("");
    setSortBy("popular");
  }

  function applyPricePreset(min?: number, max?: number) {
    setMinPriceInput(typeof min === "number" ? String(min) : "");
    setMaxPriceInput(typeof max === "number" ? String(max) : "");
  }

  const quantityById = useMemo(
    () => new Map(cart.map((c) => [c.menuItemId, c.quantity])),
    [cart]
  );

  const browseCategories = useMemo(
    () => summarizeBrowseCategories(overview.menu),
    [overview.menu]
  );

  const activeCategoryLabel =
    t.categories.browseLabels[browseCategory] ??
    browseCategories.find((c) => c.id === browseCategory)?.label ??
    t.categories.browseLabels.ALL;

  const filteredMenu = useMemo(
    () =>
      filterMenuItems(overview.menu, {
        q: search,
        browseCategory,
        quickGrabOnly,
        availableOnly,
        dietary,
        minPriceRupees: Number.isFinite(parsedMinPrice)
          ? parsedMinPrice
          : undefined,
        maxPriceRupees: Number.isFinite(parsedMaxPrice)
          ? parsedMaxPrice
          : undefined,
        sortBy,
      }),
    [
      overview.menu,
      search,
      browseCategory,
      quickGrabOnly,
      availableOnly,
      dietary,
      parsedMinPrice,
      parsedMaxPrice,
      sortBy,
    ]
  );

  const activeStudentOrder = useMemo(() => {
    const liveIds = new Map(overview.orders.map((o) => [o.id, o]));
    for (const saved of recentOrders) {
      const live = liveIds.get(saved.id) ?? saved;
      if (
        live.status !== "picked_up" &&
        live.status !== "completed" &&
        live.status !== "cancelled"
      ) {
        return live;
      }
    }
    return null;
  }, [recentOrders, overview]);

  return (
    <div className="space-y-0">
      {/* Hero Section */}
      <HeroSection />

      {/* How It Works */}
      <HowItWorks />

      {/* Live Crowd Meter */}
      <CrowdMeter crowd={overview.crowd} />

      {/* Active Token Banner + One-Tap Reorder */}
      {(activeStudentOrder || recentOrders.length > 0) && (
        <section className="py-8 px-6 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {activeStudentOrder && (
              <Link
                href={`/orders/${activeStudentOrder.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 transition hover:border-emerald-300"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-700 text-white">
                    <Ticket className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                      {t.home.activeOrderToken} • {activeStudentOrder.slotLabel}
                    </div>
                    <div className="text-lg font-extrabold text-slate-900">
                      #{activeStudentOrder.tokenCode} —{" "}
                      <span>
                        {t.orders.statusLabels[activeStudentOrder.status]}
                      </span>
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-emerald-800" aria-hidden="true" />
              </Link>
            )}

            {recentOrders.length > 0 && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                    <ArrowRight className="h-3.5 w-3.5 text-tiu-blue" aria-hidden="true" />
                    {t.home.reorderFavorite}
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900">
                    {recentOrders[0].items
                      .map((i) => `${i.quantity}× ${i.name}`)
                      .join(", ")}
                  </div>
                  <div className="text-xs text-slate-600">
                    {t.home.lastPaid} {formatPricePaise(recentOrders[0].totalPaise)}
                  </div>
                </div>
                <Link
                  href="/cart"
                  onClick={(e) => {
                    setReorderError(null);
                    if (!replaceCartWithOrder(recentOrders[0], overview.menu)) {
                      e.preventDefault();
                      setReorderError(t.orders.soldOutReorder);
                    }
                  }}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-tiu-navy px-3.5 text-xs font-bold text-white hover:bg-tiu-blue"
                >
                  {t.home.reorder}
                </Link>
              </div>
            )}
          </div>
          {reorderError && (
            <div
              role="alert"
              className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-900"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <span>{reorderError}</span>
            </div>
          )}
        </section>
      )}

      {/* Break Slots Quick Summary */}
      <section className="py-8 px-6 sm:px-8 lg:px-12">
        <div className="max-w-6xl mx-auto">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-tiu-blue/10 text-tiu-blue">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              </div>
              <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                {t.home.upcomingWindows}
              </h2>
            </div>
            <Link
              href="/cart"
              className="text-xs font-bold text-tiu-blue hover:underline"
            >
              {t.home.reserveInCheckout}
            </Link>
          </div>

          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {overview.slots.map((slot) => {
              const left = Math.max(0, slot.maxOrders - slot.reservedCount);
              const isFull = !slot.isActive || left === 0;
              return (
                <div
                  key={slot.id}
                  className={`min-w-[165px] shrink-0 rounded-xl border px-3 py-2 text-xs ${
                    isFull
                      ? "border-slate-200 bg-slate-100 text-slate-600"
                      : left <= 3
                        ? "border-amber-200 bg-amber-50 text-amber-950"
                        : "border-emerald-200 bg-emerald-50/60 text-slate-800"
                  }`}
                >
                  <div className="font-bold text-slate-900">{slot.label}</div>
                  <div className="truncate text-xs text-slate-600">
                    {slot.breakName}
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 font-bold">
                    {isFull ? (
                      <Lock className="h-3 w-3 shrink-0 text-rose-700" aria-hidden="true" />
                    ) : left <= 3 ? (
                      <AlertTriangle className="h-3 w-3 shrink-0 text-amber-700" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-700" aria-hidden="true" />
                    )}
                    <span>
                      {isFull
                        ? slot.isActive
                          ? t.home.slotFull
                          : t.home.paused
                        : t.home.spotsOpen(left, slot.maxOrders)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Items: Popular & Express */}
      <FeaturedItems menu={overview.menu} />

      {/* Budget-Friendly Meals (live-synced under ₹30 / ₹50 / ₹100 caps) */}
      <BudgetFriendlyMeals menu={overview.menu} />

      {/* Announcements & Opening Hours */}
      <AnnouncementsBar />

      {/* Menu Controls & Food Discovery System */}
      <section id="menu" className="py-8 px-6 sm:px-8 lg:px-12 space-y-6">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl mb-1.5">
                {t.home.menuHeading}
              </h2>
              <p aria-live="polite" className="text-sm text-slate-600">
                {t.home.showingPrefix}{" "}
                <span className="font-bold text-slate-900">
                  {filteredMenu.length}
                </span>{" "}
                {t.home.of}{" "}
                <span className="font-semibold text-slate-700">
                  {overview.menu.length}
                </span>{" "}
                {filteredMenu.length === 1
                  ? t.home.itemSingular
                  : t.home.itemPlural}{" "}
                {t.home.inWord}{" "}
                <span className="font-bold text-tiu-navy">
                  {activeCategoryLabel}
                </span>
                .
              </p>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex min-h-[44px] w-fit items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-extrabold text-rose-800 transition hover:bg-rose-100"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {t.home.clearFilters}
              </button>
            )}
          </div>

          {/* Prominent Search & Multi-Filter Control Panel */}
          <div
            role="search"
            aria-label={t.home.searchAria}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
          >
            {/* Search Input + Quick Sort */}
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="relative flex-1">
                <label htmlFor="menu-search-input" className="sr-only">
                  {t.home.searchAria}
                </label>
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500"
                />
                <input
                  id="menu-search-input"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.home.searchPlaceholder}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-slate-50/70 pl-11 pr-12 text-sm font-medium text-slate-900 placeholder:text-slate-500 transition focus:border-tiu-navy focus:bg-white"
                />
                {search && (
                  <button
                    type="button"
                    aria-label={t.home.clearSearchAria}
                    onClick={() => setSearch("")}
                    className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="menu-sort-select" className="sr-only">
                  {t.home.sortAria}
                </label>
                <SlidersHorizontal
                  className="h-4 w-4 shrink-0 text-slate-600"
                  aria-hidden="true"
                />
                <select
                  id="menu-sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as MenuSortOption)}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-800 focus:border-tiu-navy md:w-52"
                >
                  <option value="popular">{t.home.sortOptions.popular}</option>
                  <option value="price_asc">{t.home.sortOptions.price_asc}</option>
                  <option value="price_desc">{t.home.sortOptions.price_desc}</option>
                  <option value="fastest">{t.home.sortOptions.fastest}</option>
                </select>
              </div>
            </div>

            {/* Popular Search Keyword Chips */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-semibold text-slate-600 mr-1">
                {t.home.quickSearch}
              </span>
              {QUICK_SEARCH_KEYWORDS.map((kw) => {
                const active =
                  search.trim().toLowerCase() === kw.toLowerCase();
                return (
                  <button
                    key={kw}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSearch(active ? "" : kw)}
                    className={`min-h-[40px] rounded-full px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? "bg-tiu-navy text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {kw}
                  </button>
                );
              })}
            </div>

            {/* Dietary + Speed & Availability Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
              <div
                role="group"
                aria-label={t.home.dietLabel}
                className="flex flex-wrap items-center gap-1.5"
              >
                <span className="mr-1 text-xs font-bold uppercase tracking-wide text-slate-600">
                  {t.home.dietLabel}
                </span>
                {(
                  [
                    { id: "ALL", label: t.home.dietAll, dot: null },
                    { id: "veg", label: t.home.dietVeg, dot: "bg-emerald-600" },
                    { id: "non_veg", label: t.home.dietNonVeg, dot: "bg-rose-600" },
                    { id: "vegan", label: t.home.dietVegan, dot: "bg-teal-600" },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={dietary === d.id}
                    onClick={() => setDietary(d.id)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition ${
                      dietary === d.id
                        ? "bg-slate-900 text-white shadow-sm"
                        : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {d.dot && (
                      <span
                        className={`h-2 w-2 rounded-full ${d.dot}`}
                        aria-hidden="true"
                      />
                    )}
                    {d.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={quickGrabOnly}
                  onClick={() => setQuickGrabOnly((v) => !v)}
                  className={`min-h-[44px] rounded-full px-3.5 text-xs font-bold transition ${
                    quickGrabOnly
                      ? "bg-amber-400 text-tiu-navy shadow-sm ring-2 ring-amber-500/40"
                      : "border border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100"
                  }`}
                >
                  {t.home.quickGrabFilter}
                </button>
                <button
                  type="button"
                  aria-pressed={availableOnly}
                  onClick={() => setAvailableOnly((v) => !v)}
                  className={`min-h-[44px] rounded-full px-3.5 text-xs font-bold transition ${
                    availableOnly
                      ? "bg-emerald-700 text-white shadow-sm"
                      : "border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                  }`}
                >
                  {t.home.inStockOnly}
                </button>
              </div>
            </div>

            {/* Price Range Filter Row */}
            <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div
                role="group"
                aria-label={t.home.priceLabel}
                className="flex flex-wrap items-center gap-1.5"
              >
                <span className="mr-1 text-xs font-bold uppercase tracking-wide text-slate-600">
                  {t.home.priceLabel}
                </span>
                {PRICE_RANGE_PRESETS.map((preset) => {
                  const presetMin =
                    typeof preset.minPriceRupees === "number"
                      ? String(preset.minPriceRupees)
                      : "";
                  const presetMax =
                    typeof preset.maxPriceRupees === "number"
                      ? String(preset.maxPriceRupees)
                      : "";
                  const isActive =
                    minPriceInput === presetMin && maxPriceInput === presetMax;
                  const presetLabel =
                    t.home.pricePresets[
                      preset.id as keyof typeof t.home.pricePresets
                    ] ?? preset.label;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() =>
                        applyPricePreset(
                          preset.minPriceRupees,
                          preset.maxPriceRupees
                        )
                      }
                      className={`min-h-[44px] rounded-xl px-3 text-xs font-bold transition ${
                        isActive
                          ? "bg-tiu-navy text-white shadow-sm"
                          : "border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {presetLabel}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-600">
                  {t.home.customRupees}
                </span>
                <label htmlFor="min-price-input" className="sr-only">
                  {t.home.minPricePlaceholder}
                </label>
                <input
                  id="min-price-input"
                  type="number"
                  min={0}
                  max={1000}
                  inputMode="numeric"
                  aria-invalid={isInvalidPriceRange}
                  value={minPriceInput}
                  onChange={(e) => setMinPriceInput(e.target.value.replace(/-/g, ""))}
                  placeholder={t.home.minPricePlaceholder}
                  className="min-h-[44px] w-24 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:border-tiu-navy"
                />
                <span aria-hidden="true" className="text-slate-600">–</span>
                <label htmlFor="max-price-input" className="sr-only">
                  {t.home.maxPricePlaceholder}
                </label>
                <input
                  id="max-price-input"
                  type="number"
                  min={0}
                  max={1000}
                  inputMode="numeric"
                  aria-invalid={isInvalidPriceRange}
                  value={maxPriceInput}
                  onChange={(e) => setMaxPriceInput(e.target.value.replace(/-/g, ""))}
                  placeholder={t.home.maxPricePlaceholder}
                  className="min-h-[44px] w-24 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:border-tiu-navy"
                />
              </div>
            </div>

            {isInvalidPriceRange && (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900"
              >
                {t.home.invalidPriceWarning(
                  parsedMinPrice ?? 0,
                  parsedMaxPrice ?? 0
                )}{" "}
                <button
                  type="button"
                  onClick={() => applyPricePreset(undefined, undefined)}
                  className="underline font-extrabold"
                >
                  {t.home.clearPriceFilter}
                </button>
                .
              </div>
            )}
          </div>

          {/* Visual Food Category Cards */}
          <CategoryCards
            categories={browseCategories}
            selectedCategory={browseCategory}
            onSelect={setBrowseCategory}
          />

          {/* Menu Grid or Helpful Empty State */}
          {filteredMenu.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm sm:p-12">
              <SearchX className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
              <h3 className="mt-3 text-lg font-extrabold text-slate-900">
                {search.trim()
                  ? t.home.noDishesForQuery(search.trim())
                  : t.home.noFilterMatches}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
                {t.home.emptyHint}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                {search.trim() && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 hover:bg-slate-50"
                  >
                    {t.home.clearSearchText}
                  </button>
                )}
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-tiu-navy px-5 text-xs font-extrabold text-white hover:bg-tiu-blue"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.home.clearAllFilters}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMenu.map((item) => (
                <MenuCard
                  key={item.id}
                  item={item}
                  quantity={quantityById.get(item.id) ?? 0}
                  onAdd={() => addItem(item)}
                  onDecrement={() => decrementItem(item.id)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Sticky Thumb-Reachable Cart Bar (clears mobile bottom nav) */}
      {totalItems > 0 && (
        <div className="fixed bottom-16 left-0 right-0 z-30 mx-auto max-w-3xl px-4 md:bottom-4">
          <Link
            href="/cart"
            className="flex min-h-[56px] items-center justify-between gap-4 rounded-2xl bg-tiu-navy px-5 py-3 text-white shadow-2xl ring-1 ring-white/15 transition hover:bg-tiu-blue"
          >
            <div>
              <div className="flex items-center gap-2 text-sm font-extrabold">
                <span>
                  {totalItems}{" "}
                  {totalItems === 1
                    ? t.home.itemSingular
                    : t.home.itemPlural}
                </span>
                <span aria-hidden="true">•</span>
                <span className="text-tiu-saffron">
                  {formatPricePaise(totalPaise)}
                </span>
              </div>
              <div className="text-xs text-slate-200">
                {isAllQuickGrab
                  ? t.home.expressEligible
                  : t.home.reserveSlotNext}
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-tiu-saffron px-4 py-2 text-xs font-extrabold text-tiu-navy sm:text-sm">
              {t.home.chooseSlotPreOrder}
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}
