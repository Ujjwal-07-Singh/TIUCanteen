"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Clock,
  RotateCcw,
  Search,
  Sparkles,
  Ticket,
  Zap,
} from "lucide-react";
import { useCart } from "@/components/CartContext";
import { CrowdMeter } from "@/components/CrowdMeter";
import { MenuCard } from "@/components/MenuCard";
import { formatPricePaise } from "@/lib/pricing";
import { useCanteenStream } from "@/lib/useCanteenStream";
import type {
  CanteenOverview,
  DietaryTag,
  MenuCategory,
} from "@/types/canteen";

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
    recentOrders,
    addItem,
    decrementItem,
    replaceCartWithOrder,
  } = useCart();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("ALL");
  const [dietary, setDietary] = useState<DietaryFilter>("ALL");
  const [sortBy, setSortBy] = useState<SortMode>("popular");

  const quantityById = useMemo(
    () => new Map(cart.map((c) => [c.menuItemId, c.quantity])),
    [cart]
  );

  const filteredMenu = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = overview.menu.filter((item) => {
      if (category === "QUICK_GRAB" && !item.isQuickGrab) return false;
      if (
        category !== "ALL" &&
        category !== "QUICK_GRAB" &&
        item.category !== category
      ) {
        return false;
      }
      if (dietary !== "ALL" && item.dietaryTag !== dietary) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      // Push sold out items to bottom for faster rush-hour browsing
      const aAvail = a.isAvailable && a.dailyStock > 0 ? 1 : 0;
      const bAvail = b.isAvailable && b.dailyStock > 0 ? 1 : 0;
      if (aAvail !== bAvail) return bAvail - aAvail;

      if (sortBy === "price_asc") return a.pricePaise - b.pricePaise;
      if (sortBy === "fastest") return a.prepTimeMins - b.prepTimeMins;
      return (b.popular ? 1 : 0) - (a.popular ? 1 : 0);
    });
  }, [overview.menu, search, category, dietary, sortBy]);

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
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-tiu-navy via-tiu-blue to-slate-900 p-5 text-white shadow-md sm:p-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-tiu-saffron">
              <Sparkles className="h-3.5 w-3.5" />
              Techno India University • Beat the Break Rush
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Pre-order from class. Pick up by token—zero counter queue.
            </h1>
            <p className="text-sm leading-relaxed text-slate-200">
              Browse transparent ₹ menu prices, reserve a capped break-time
              pickup window, or use the{" "}
              <strong className="text-tiu-saffron">Quick-Grab Express</strong>{" "}
              lane for 1–2 min snacks &amp; drinks.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setCategory("QUICK_GRAB")}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-tiu-saffron px-4 py-2.5 text-sm font-extrabold text-tiu-navy shadow-sm transition hover:bg-amber-400"
            >
              <Zap className="h-4 w-4" />
              1-Tap Quick-Grab
            </button>
            <Link
              href="/display"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              Live Token Board
            </Link>
          </div>
        </div>
      </section>

      {/* Live Crowd Meter */}
      <CrowdMeter crowd={overview.crowd} />

      {/* Active Token Banner + One-Tap Reorder */}
      {(activeStudentOrder || recentOrders.length > 0) && (
        <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {activeStudentOrder && (
            <Link
              href={`/orders/${activeStudentOrder.id}`}
              className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 transition hover:border-emerald-300"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <Ticket className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                    Active Order Token • {activeStudentOrder.slotLabel}
                  </div>
                  <div className="text-lg font-extrabold text-slate-900">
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
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <RotateCcw className="h-3.5 w-3.5 text-tiu-blue" />
                  1-Tap Reorder Favorite
                </div>
                <div className="mt-0.5 text-sm font-bold text-slate-900">
                  {recentOrders[0].items
                    .map((i) => `${i.quantity}× ${i.name}`)
                    .join(", ")}
                </div>
                <div className="text-xs text-slate-500">
                  Last paid {formatPricePaise(recentOrders[0].totalPaise)}
                </div>
              </div>
              <Link
                href="/cart"
                onClick={() =>
                  replaceCartWithOrder(recentOrders[0], overview.menu)
                }
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-tiu-navy px-3.5 text-xs font-bold text-white hover:bg-tiu-blue"
              >
                Reorder
              </Link>
            </div>
          )}
        </section>
      )}

      {/* Break Slots Quick Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-tiu-blue" />
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">
              Upcoming Break Pickup Windows
            </h2>
          </div>
          <Link
            href="/cart"
            className="text-xs font-bold text-tiu-blue hover:underline"
          >
            Reserve slot in Checkout →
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
                    ? "border-slate-200 bg-slate-100 text-slate-400"
                    : left <= 3
                      ? "border-amber-200 bg-amber-50 text-amber-950"
                      : "border-emerald-200 bg-emerald-50/60 text-slate-800"
                }`}
              >
                <div className="font-bold">{slot.label}</div>
                <div className="truncate text-[11px] opacity-80">
                  {slot.breakName}
                </div>
                <div className="mt-1 font-bold">
                  {isFull
                    ? slot.isActive
                      ? "Slot Full"
                      : "Paused"
                    : `${left}/${slot.maxOrders} spots open`}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Menu Controls */}
      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
              Canteen Menu &amp; Price List
            </h2>
            <p className="text-xs text-slate-600">
              Live prices in ₹ with estimated prep time &amp; real-time stock.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-64 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search snacks, chai, meals..."
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-tiu-navy focus:ring-2 focus:ring-tiu-navy/15"
              />
            </div>

            <select
              aria-label="Sort menu"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-tiu-navy"
            >
              <option value="popular">Sort: Popular</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="fastest">Fastest Prep</option>
            </select>
          </div>
        </div>

        {/* Category & Dietary Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "ALL", label: "All Items" },
                { id: "QUICK_GRAB", label: "⚡ Quick-Grab (1–2 min)" },
                { id: "Beverages & Mocktails", label: "Beverages & Mocktails" },
                { id: "Maggi & Combos", label: "Maggi & Combos" },
                { id: "Rolls, Frankies & Pao", label: "Rolls & Pao" },
                { id: "Appetizers & Starters", label: "Appetizers & Starters" },
                { id: "Biryani", label: "Biryani" },
                { id: "North Indian & Breads", label: "North Indian & Breads" },
                { id: "Desserts", label: "Desserts" },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setCategory(pill.id)}
                className={`min-h-[38px] rounded-full px-3.5 text-xs font-bold transition ${
                  category === pill.id
                    ? "bg-tiu-navy text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex gap-1.5">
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
                className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold transition ${
                  dietary === d.id
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {/* Menu Grid */}
        {filteredMenu.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
            No menu items match your filters.{" "}
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategory("ALL");
                setDietary("ALL");
              }}
              className="font-bold text-tiu-blue underline"
            >
              Reset filters
            </button>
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

      {/* Sticky Thumb-Reachable Cart Bar */}
      {totalItems > 0 && (
        <div className="fixed bottom-4 left-0 right-0 z-30 mx-auto max-w-3xl px-4">
          <Link
            href="/cart"
            className="flex min-h-[56px] items-center justify-between gap-4 rounded-2xl bg-tiu-navy px-5 py-3 text-white shadow-xl ring-1 ring-white/15 transition hover:bg-tiu-blue"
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
                  ? "⚡ Quick-Grab Express Lane eligible"
                  : "Reserve a break-time pickup slot next"}
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-xl bg-tiu-saffron px-4 py-2 text-xs font-extrabold text-tiu-navy sm:text-sm">
              Choose Slot &amp; Pre-Order
              <ArrowRight className="h-4 w-4" />
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}
