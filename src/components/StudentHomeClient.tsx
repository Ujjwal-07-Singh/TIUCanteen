"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Coffee,
  Lock,
  RotateCcw,
  Search,
  Sparkles,
  Ticket,
  Utensils,
  Zap,
} from "lucide-react";
import { useCart } from "@/components/CartContext";
import { CrowdMeter } from "@/components/CrowdMeter";
import { MenuCard } from "@/components/MenuCard";
import {
  BEVERAGE_CATEGORIES,
  filterMenuItems,
  FOOD_CATEGORIES,
  getMenuSection,
  summarizeMenuCategories,
} from "@/lib/menu-filter";
import { formatPricePaise } from "@/lib/pricing";
import { useCanteenStream } from "@/lib/useCanteenStream";
import type {
  CanteenOverview,
  DietaryTag,
  MenuCategory,
  MenuItem,
  MenuSection,
} from "@/types/canteen";

type SectionFilter = "ALL" | MenuSection;
type CategoryFilter = "ALL" | "QUICK_GRAB" | MenuCategory;
type DietaryFilter = "ALL" | DietaryTag;
type SortMode = "popular" | "price_asc" | "fastest";

export function StudentHomeClient({
  initialOverview,
}: {
  initialOverview: CanteenOverview;
}) {
  const { data } = useCanteenStream(initialOverview);
  const overview = data ?? initialOverview;

  const {
    cart,
    totalItems,
    totalPaise,
    isAllQuickGrab,
    selectedSlotId,
    recentOrders,
    addItem,
    decrementItem,
    setSelectedSlotId,
    replaceCartWithOrder,
    openDrawer,
  } = useCart();

  const [search, setSearch] = useState("");
  const [section, setSection] = useState<SectionFilter>("ALL");
  const [category, setCategory] = useState<CategoryFilter>("ALL");
  const [dietary, setDietary] = useState<DietaryFilter>("ALL");
  const [underSixtyOnly, setUnderSixtyOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortMode>("popular");

  const quantityById = useMemo(
    () => new Map(cart.map((c) => [c.menuItemId, c.quantity])),
    [cart]
  );

  const categorySummaries = useMemo(
    () => summarizeMenuCategories(overview.menu),
    [overview.menu]
  );

  const foodCount = useMemo(
    () => overview.menu.filter((m) => getMenuSection(m.category) === "food").length,
    [overview.menu]
  );
  const beverageCount = useMemo(
    () =>
      overview.menu.filter((m) => getMenuSection(m.category) === "beverage").length,
    [overview.menu]
  );

  const filteredMenu = useMemo(
    () =>
      filterMenuItems(overview.menu, {
        q: search,
        section,
        category,
        dietary,
        maxPriceRupees: underSixtyOnly ? 60 : undefined,
        sortBy,
      }),
    [overview.menu, search, section, category, dietary, underSixtyOnly, sortBy]
  );

  const groupedSections = useMemo(() => {
    const showGrouped =
      category === "ALL" && !search.trim() && !underSixtyOnly && dietary === "ALL";
    if (!showGrouped) return null;

    const buildGroups = (cats: MenuCategory[]) => {
      const byCat = new Map<MenuCategory, MenuItem[]>();
      for (const cat of cats) byCat.set(cat, []);
      for (const item of filteredMenu) {
        byCat.get(item.category)?.push(item);
      }
      return cats
        .map((cat) => ({ category: cat, items: byCat.get(cat) ?? [] }))
        .filter((g) => g.items.length > 0);
    };

    return {
      beverages:
        section === "ALL" || section === "beverage"
          ? buildGroups(BEVERAGE_CATEGORIES)
          : [],
      food:
        section === "ALL" || section === "food"
          ? buildGroups(FOOD_CATEGORIES)
          : [],
    };
  }, [section, category, search, underSixtyOnly, dietary, filteredMenu]);

  const activeStudentOrder = useMemo(() => {
    const liveIds = new Map(overview.orders.map((o) => [o.id, o]));
    for (const saved of recentOrders) {
      const live = liveIds.get(saved.id) ?? saved;
      if (live.status !== "picked_up" && live.status !== "cancelled") {
        return live;
      }
    }
    return null;
  }, [recentOrders, overview.orders]);

  return (
    <div className="space-y-5">
      {/* Compact Hero + Quick Actions */}
      <section className="rounded-3xl bg-gradient-to-br from-tiu-navy via-tiu-blue to-slate-900 p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-tiu-saffron">
              <Sparkles className="h-3.5 w-3.5" />
              Techno India University • Zero Break-Time Queues
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Pick a break slot, tap your food, collect by token.
            </h1>
            <p className="text-xs leading-relaxed text-slate-200 sm:text-sm">
              Full campus menu with live ₹ price tags. Choose{" "}
              <strong className="text-tiu-saffron">⚡ Quick-Grab</strong> for
              1–2 min express pickup or reserve a capped break window.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setCategory("QUICK_GRAB");
                setUnderSixtyOnly(false);
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-tiu-saffron px-4 text-xs font-extrabold text-tiu-navy shadow-sm transition hover:bg-amber-400 sm:text-sm"
            >
              <Zap className="h-4 w-4" />
              Express 1–2 Min
            </button>
            <button
              type="button"
              onClick={() => {
                setCategory("ALL");
                setUnderSixtyOnly((v) => !v);
              }}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-4 text-xs font-bold transition sm:text-sm ${
                underSixtyOnly
                  ? "border-tiu-saffron bg-tiu-saffron/20 text-tiu-saffron"
                  : "border-white/25 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              Under ₹60
            </button>
            <Link
              href="/display"
              className="inline-flex min-h-[44px] items-center rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white transition hover:bg-white/20 sm:text-sm"
            >
              Token Board
            </Link>
          </div>
        </div>
      </section>

      {/* Live Crowd Meter */}
      <CrowdMeter crowd={overview.crowd} />

      {/* Active Token + 1-Tap Reorder */}
      {(activeStudentOrder || recentOrders.length > 0) && (
        <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {activeStudentOrder && (
            <Link
              href={`/orders/${activeStudentOrder.id}`}
              className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 transition hover:border-emerald-300"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <Ticket className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">
                    Active Pass • {activeStudentOrder.slotLabel}
                  </div>
                  <div className="text-base font-extrabold text-slate-900">
                    #{activeStudentOrder.tokenCode} —{" "}
                    <span className="capitalize">
                      {activeStudentOrder.status.replace("_", " ")}
                    </span>
                  </div>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 text-emerald-700" />
            </Link>
          )}

          {recentOrders.length > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  <RotateCcw className="h-3.5 w-3.5 text-tiu-blue" />
                  1-Tap Reorder
                </div>
                <div className="mt-0.5 truncate text-sm font-bold text-slate-900">
                  {recentOrders[0].items
                    .map((i) => `${i.quantity}× ${i.name}`)
                    .join(", ")}
                </div>
                <div className="text-xs text-slate-500">
                  {formatPricePaise(recentOrders[0].totalPaise)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  replaceCartWithOrder(recentOrders[0], overview.menu);
                  openDrawer();
                }}
                className="inline-flex min-h-[42px] shrink-0 items-center rounded-xl bg-tiu-navy px-3.5 text-xs font-bold text-white hover:bg-tiu-blue"
              >
                Reorder
              </button>
            </div>
          )}
        </section>
      )}

      {/* Interactive Break Slot Strip (Tap to Pick Right Here) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-tiu-blue" />
            <h2 className="text-sm font-extrabold text-slate-900">
              1. Tap Your Break Pickup Slot
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            Selected slot syncs to your tray
          </span>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {overview.slots.map((slot) => {
            const left = Math.max(0, slot.maxOrders - slot.reservedCount);
            const isFull = !slot.isActive || left === 0;
            const isSelected = slot.id === selectedSlotId && !isFull;

            return (
              <button
                key={slot.id}
                type="button"
                disabled={isFull}
                onClick={() => setSelectedSlotId(slot.id)}
                className={`min-w-[164px] shrink-0 rounded-xl border px-3 py-2 text-left text-xs transition ${
                  isFull
                    ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                    : isSelected
                      ? "border-tiu-navy bg-tiu-navy text-white shadow-sm"
                      : left <= 3
                        ? "border-amber-200 bg-amber-50 text-amber-950 hover:border-amber-400"
                        : "border-slate-200 bg-slate-50 text-slate-800 hover:border-tiu-blue"
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-bold">
                  <span>{slot.label}</span>
                  {isFull ? (
                    <Lock className="h-3 w-3" />
                  ) : isSelected ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-tiu-saffron" />
                  ) : null}
                </div>
                <div className="truncate text-[11px] opacity-80">
                  {slot.breakName}
                </div>
                <div className="mt-1 text-[11px] font-bold">
                  {isFull
                    ? slot.isActive
                      ? "FULL"
                      : "Paused"
                    : `${left}/${slot.maxOrders} spots open`}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Sticky Search, Food vs Beverages Switcher & Category Navigation */}
      <section className="space-y-4">
        {/* Distinct Food vs Beverages Master Switcher */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
          <button
            type="button"
            onClick={() => {
              setSection("ALL");
              setCategory("ALL");
            }}
            className={`min-h-[44px] rounded-xl px-3 text-xs font-extrabold transition sm:text-sm ${
              section === "ALL"
                ? "bg-tiu-navy text-white shadow-sm"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            All ({overview.menu.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setSection("food");
              setCategory("ALL");
            }}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition sm:text-sm ${
              section === "food"
                ? "bg-amber-500 text-tiu-navy shadow-sm"
                : "text-slate-700 hover:bg-amber-50"
            }`}
          >
            <Utensils className="h-4 w-4" />
            Food ({foodCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setSection("beverage");
              setCategory("ALL");
            }}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition sm:text-sm ${
              section === "beverage"
                ? "bg-sky-600 text-white shadow-sm"
                : "text-slate-700 hover:bg-sky-50"
            }`}
          >
            <Coffee className="h-4 w-4" />
            Beverages ({beverageCount})
          </button>
        </div>

        <div className="sticky top-[61px] z-20 -mx-4 border-y border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur-md">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search biryani, kathi roll, maggi, chai, paneer..."
                className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-tiu-navy focus:ring-2 focus:ring-tiu-navy/15"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "ALL", label: "All" },
                  { id: "veg", label: "Veg" },
                  { id: "vegan", label: "Vegan" },
                  { id: "non_veg", label: "Non-Veg" },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDietary(d.id)}
                  className={`min-h-[38px] rounded-xl px-3 text-xs font-bold transition ${
                    dietary === d.id
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {d.label}
                </button>
              ))}

              <select
                aria-label="Sort menu"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortMode)}
                className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 outline-none focus:border-tiu-navy"
              >
                <option value="popular">Popular</option>
                <option value="price_asc">₹ Low → High</option>
                <option value="fastest">Fastest</option>
              </select>
            </div>
          </div>

          {/* Horizontal Category Pills with Counts */}
          <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => {
                setCategory("ALL");
                setUnderSixtyOnly(false);
              }}
              className={`min-h-[36px] shrink-0 rounded-full px-3.5 text-xs font-bold transition ${
                category === "ALL" && !underSixtyOnly
                  ? "bg-tiu-navy text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300"
              }`}
            >
              All ({overview.menu.length})
            </button>
            <button
              type="button"
              onClick={() => setCategory("QUICK_GRAB")}
              className={`min-h-[36px] shrink-0 rounded-full px-3.5 text-xs font-bold transition ${
                category === "QUICK_GRAB"
                  ? "bg-amber-400 text-tiu-navy shadow-sm"
                  : "border border-amber-200 bg-amber-50 text-amber-950 hover:bg-amber-100"
              }`}
            >
              ⚡ Quick-Grab
            </button>
            <button
              type="button"
              onClick={() => setUnderSixtyOnly((v) => !v)}
              className={`min-h-[36px] shrink-0 rounded-full px-3.5 text-xs font-bold transition ${
                underSixtyOnly
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "border border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
              }`}
            >
              Under ₹60
            </button>
            {categorySummaries
              .filter((cs) => section === "ALL" || cs.section === section)
              .map((cs) => (
                <button
                  key={cs.category}
                  type="button"
                  onClick={() => setCategory(cs.category)}
                  className={`min-h-[36px] shrink-0 rounded-full px-3.5 text-xs font-bold transition ${
                    category === cs.category
                      ? "bg-tiu-navy text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  }`}
                >
                  {cs.category} ({cs.totalCount})
                </button>
              ))}
          </div>
        </div>

        {/* Menu Display: Separated Beverages & Food Sections */}
        {filteredMenu.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
            No items match your current filter.{" "}
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSection("ALL");
                setCategory("ALL");
                setDietary("ALL");
                setUnderSixtyOnly(false);
              }}
              className="font-bold text-tiu-blue underline"
            >
              Show all {overview.menu.length} items
            </button>
          </div>
        ) : groupedSections ? (
          <div className="space-y-10">
            {/* Separate Beverages Section */}
            {groupedSections.beverages.length > 0 && (
              <div className="space-y-4 rounded-3xl border border-sky-200 bg-sky-50/50 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white">
                      <Coffee className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        Campus Beverages &amp; Mocktails
                      </h2>
                      <p className="text-xs text-slate-600">
                        Quick-grab tea, coffee, lassi, chaas &amp; mocktails
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection("beverage")}
                    className="text-xs font-bold text-sky-700 hover:underline"
                  >
                    Beverages only →
                  </button>
                </div>

                {groupedSections.beverages.map((group) => (
                  <div
                    key={group.category}
                    className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    {group.items.map((item) => (
                      <MenuCard
                        key={item.id}
                        item={item}
                        quantity={quantityById.get(item.id) ?? 0}
                        onAdd={() => addItem(item)}
                        onDecrement={() => decrementItem(item.id)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}

            {/* Separate Food Section */}
            {groupedSections.food.length > 0 && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-tiu-navy">
                      <Utensils className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        Campus Food Menu
                      </h2>
                      <p className="text-xs text-slate-600">
                        Maggi, Rolls, Starters, Biryani, North Indian &amp;
                        Desserts
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection("food")}
                    className="text-xs font-bold text-amber-900 hover:underline"
                  >
                    Food only →
                  </button>
                </div>

                {groupedSections.food.map((group) => (
                  <div key={group.category} className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <h3 className="text-base font-extrabold text-slate-900 sm:text-lg">
                        {group.category}{" "}
                        <span className="text-xs font-semibold text-slate-500">
                          ({group.items.length})
                        </span>
                      </h3>
                      <button
                        type="button"
                        onClick={() => setCategory(group.category)}
                        className="text-xs font-bold text-tiu-blue hover:underline"
                      >
                        Filter only →
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {group.items.map((item) => (
                        <MenuCard
                          key={item.id}
                          item={item}
                          quantity={quantityById.get(item.id) ?? 0}
                          onAdd={() => addItem(item)}
                          onDecrement={() => decrementItem(item.id)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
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
      </section>

      {/* Floating Quick Checkout Bar (Opens Slide-Over Drawer) */}
      {totalItems > 0 && (
        <div className="fixed bottom-16 left-0 right-0 z-30 mx-auto max-w-3xl px-4 md:bottom-4">
          <button
            type="button"
            onClick={openDrawer}
            className="flex min-h-[56px] w-full items-center justify-between gap-4 rounded-2xl bg-tiu-navy px-5 py-3 text-left text-white shadow-xl ring-1 ring-white/15 transition hover:bg-tiu-blue"
          >
            <div>
              <div className="flex items-center gap-2 text-sm font-extrabold">
                <span>
                  {totalItems} {totalItems === 1 ? "item" : "items"}
                </span>
                <span>•</span>
                <span className="text-tiu-saffron">
                  {formatPricePaise(totalPaise)}
                </span>
              </div>
              <div className="text-[11px] text-slate-300">
                {isAllQuickGrab
                  ? "⚡ Quick-Grab Express • Split Bill & Card Pay ready"
                  : "Tap to confirm slot, split bill or pay by card"}
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-xl bg-tiu-saffron px-4 py-2 text-xs font-extrabold text-tiu-navy sm:text-sm">
              Review &amp; Book
              <ArrowRight className="h-4 w-4" />
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
