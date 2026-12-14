"use client";

import { useState } from "react";
import { PlusCircle, Settings, ShieldCheck } from "lucide-react";
import { formatPricePaise } from "@/lib/pricing";
import { useCanteenStream } from "@/lib/useCanteenStream";
import type { DietaryTag, MenuCategory } from "@/types/canteen";

export default function AdminPage() {
  const { data, refresh } = useCanteenStream();
  const [busySlotId, setBusySlotId] = useState<string | null>(null);
  const [slotError, setSlotError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<MenuCategory>("Maggi & Combos");
  const [priceRupees, setPriceRupees] = useState("60");
  const [prepTimeMins, setPrepTimeMins] = useState("5");
  const [dailyStock, setDailyStock] = useState("30");
  const [dietaryTag, setDietaryTag] = useState<DietaryTag>("veg");
  const [isQuickGrab, setIsQuickGrab] = useState(false);
  const [savingItem, setSavingItem] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const slots = data?.slots ?? [];
  const orders = data?.orders ?? [];
  const menu = data?.menu ?? [];

  const totalRevenuePaise = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.totalPaise, 0);

  async function updateSlot(
    slotId: string,
    patch: { maxOrders?: number; isActive?: boolean }
  ) {
    setBusySlotId(slotId);
    setSlotError(null);
    try {
      const res = await fetch(`/api/slots/${slotId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setSlotError(err.error ?? "Failed to update break slot.");
        return;
      }
      await refresh();
    } catch {
      setSlotError("Network error while updating break slot.");
    } finally {
      setBusySlotId(null);
    }
  }

  async function handleAddMenuItem(e: React.FormEvent) {
    e.preventDefault();
    setSavingItem(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          category,
          priceRupees: Number(priceRupees),
          prepTimeMins: Number(prepTimeMins),
          dailyStock: Number(dailyStock),
          dietaryTag,
          isQuickGrab,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback(json.error ?? "Failed to add menu item.");
        return;
      }

      setName("");
      setDescription("");
      setFeedback("Menu item added with live ₹ price tag!");
      await refresh();
    } finally {
      setSavingItem(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 rounded-2xl bg-tiu-navy p-5 text-white shadow-sm">
        <Settings className="h-7 w-7 text-tiu-saffron" />
        <div>
          <h1 className="text-xl font-extrabold sm:text-2xl">
            Canteen Admin &amp; Break-Time Capacity Control
          </h1>
          <p className="text-xs text-slate-300 sm:text-sm">
            Tune slot order caps for class breaks and add menu items with
            transparent ₹ prices.
          </p>
        </div>
      </div>

      {/* Metrics Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-500">Total Orders</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {orders.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-500">
            Pre-Order Revenue
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">
            {formatPricePaise(totalRevenuePaise)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-500">Menu Items</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {menu.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-500">Crowd Level</div>
          <div className="mt-1 text-2xl font-extrabold text-tiu-blue">
            {data?.crowd.level ?? "—"}
          </div>
        </div>
      </div>

      {/* Break Slot Capacity Editor */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-tiu-blue" />
          <h2 className="text-lg font-extrabold text-slate-900">
            Break-Time Slot Capacity Limits
          </h2>
        </div>

        {slotError && (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-900"
          >
            {slotError}
          </div>
        )}

        <div className="space-y-2.5">
          {slots.map((slot) => (
            <div
              key={slot.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
            >
              <div>
                <div className="font-bold text-slate-900">
                  {slot.label}{" "}
                  <span className="text-xs font-medium text-slate-500">
                    ({slot.breakName})
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  Booked: <strong>{slot.reservedCount}</strong> / Cap:{" "}
                  <strong>{slot.maxOrders}</strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busySlotId === slot.id || slot.maxOrders <= 5}
                  onClick={() =>
                    updateSlot(slot.id, { maxOrders: slot.maxOrders - 5 })
                  }
                  className="min-h-[38px] rounded-lg border border-slate-300 px-3 text-xs font-bold hover:bg-slate-100 disabled:opacity-40"
                >
                  -5 Cap
                </button>
                <button
                  type="button"
                  disabled={busySlotId === slot.id}
                  onClick={() =>
                    updateSlot(slot.id, { maxOrders: slot.maxOrders + 5 })
                  }
                  className="min-h-[38px] rounded-lg border border-slate-300 px-3 text-xs font-bold hover:bg-slate-100"
                >
                  +5 Cap
                </button>
                <button
                  type="button"
                  disabled={busySlotId === slot.id}
                  onClick={() =>
                    updateSlot(slot.id, { isActive: !slot.isActive })
                  }
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-extrabold ${
                    slot.isActive
                      ? "bg-emerald-100 text-emerald-900 hover:bg-rose-100 hover:text-rose-900"
                      : "bg-rose-100 text-rose-900 hover:bg-emerald-100 hover:text-emerald-900"
                  }`}
                >
                  {slot.isActive ? "Active" : "Paused"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Add Menu Item with Price Tag */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <PlusCircle className="h-5 w-5 text-tiu-blue" />
          <h2 className="text-lg font-extrabold text-slate-900">
            Add New Menu Item &amp; Price Tag
          </h2>
        </div>

        <form
          onSubmit={handleAddMenuItem}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Item Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aloo Paratha Combo"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Price (₹)
            </label>
            <input
              type="number"
              required
              min={5}
              max={2000}
              value={priceRupees}
              onChange={(e) => setPriceRupees(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Short Description
            </label>
            <input
              type="text"
              required
              minLength={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Served hot with curd and pickle."
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MenuCategory)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="Beverages & Mocktails">Beverages &amp; Mocktails</option>
              <option value="Maggi & Combos">Maggi &amp; Combos</option>
              <option value="Rolls, Frankies & Pao">Rolls, Frankies &amp; Pao</option>
              <option value="Appetizers & Starters">Appetizers &amp; Starters</option>
              <option value="Biryani">Biryani</option>
              <option value="North Indian & Breads">North Indian &amp; Breads</option>
              <option value="Desserts">Desserts</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Dietary Tag
            </label>
            <select
              value={dietaryTag}
              onChange={(e) => setDietaryTag(e.target.value as DietaryTag)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="veg">Veg</option>
              <option value="vegan">Vegan</option>
              <option value="non_veg">Non-Veg</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Prep Time (mins)
            </label>
            <input
              type="number"
              required
              min={1}
              max={45}
              value={prepTimeMins}
              onChange={(e) => setPrepTimeMins(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Daily Stock
            </label>
            <input
              type="number"
              required
              min={1}
              max={500}
              value={dailyStock}
              onChange={(e) => setDailyStock(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 sm:col-span-2">
            <input
              type="checkbox"
              checked={isQuickGrab}
              onChange={(e) => setIsQuickGrab(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Mark as Express Quick-Grab item (~1–2 min pickup lane)
          </label>

          {feedback && (
            <div className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800 sm:col-span-2">
              {feedback}
            </div>
          )}

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={savingItem}
              className="min-h-[44px] rounded-xl bg-tiu-saffron px-5 text-sm font-extrabold text-tiu-navy hover:bg-amber-400 disabled:opacity-60"
            >
              {savingItem ? "Adding Item..." : "Add Item to Live Menu"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
