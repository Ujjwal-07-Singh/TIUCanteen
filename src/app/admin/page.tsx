"use client";

import { useMemo, useState } from "react";
import { Package, Pencil, PlusCircle, Search, Settings, ShieldCheck } from "lucide-react";
import { AvailabilityBadge } from "@/components/AvailabilityBadge";
import { useLanguage } from "@/components/LanguageContext";
import {
  getItemAvailability,
  type AvailabilityStatus,
} from "@/lib/availability";
import { formatPricePaise } from "@/lib/pricing";
import { TIME_24H_REGEX } from "@/lib/slots";
import { useCanteenStream } from "@/lib/useCanteenStream";
import type { DietaryTag, MenuCategory, PickupSlot } from "@/types/canteen";

type StatusFilter = "all" | AvailabilityStatus;

export default function AdminPage() {
  const { t } = useLanguage();
  const { data, refresh } = useCanteenStream();
  const [busySlotIds, setBusySlotIds] = useState<Record<string, boolean>>({});
  const [slotError, setSlotError] = useState<string | null>(null);
  const [newBreakName, setNewBreakName] = useState("");
  const [newStartTime, setNewStartTime] = useState("16:30");
  const [newEndTime, setNewEndTime] = useState("16:45");
  const [newMaxOrders, setNewMaxOrders] = useState("20");
  const [creatingSlot, setCreatingSlot] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [editBreakName, setEditBreakName] = useState("");
  const [editStartTime, setEditStartTime] = useState("");
  const [editEndTime, setEditEndTime] = useState("");
  const [editMaxOrders, setEditMaxOrders] = useState("");

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<MenuCategory>("Maggi & Combos");
  const [priceRupees, setPriceRupees] = useState("60");
  const [prepTimeMins, setPrepTimeMins] = useState("5");
  const [dailyStock, setDailyStock] = useState("30");
  const [dietaryTag, setDietaryTag] = useState<DietaryTag>("veg");
  const [isQuickGrab, setIsQuickGrab] = useState(false);
  const [savingItem, setSavingItem] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [busyMenuIds, setBusyMenuIds] = useState<Record<string, boolean>>({});
  const [inventoryError, setInventoryError] = useState<string | null>(null);
  const [inventoryQuery, setInventoryQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const slots = data?.slots ?? [];
  const orders = data?.orders ?? [];
  const menu = useMemo(() => data?.menu ?? [], [data?.menu]);

  const inventoryStats = useMemo(() => {
    let available = 0;
    let limited = 0;
    let soldOut = 0;
    for (const item of menu) {
      const s = getItemAvailability(item).status;
      if (s === "available") available++;
      else if (s === "limited_stock") limited++;
      else soldOut++;
    }
    return { total: menu.length, available, limited, soldOut };
  }, [menu]);

  const filteredInventory = useMemo(() => {
    const q = inventoryQuery.trim().toLowerCase();
    return menu.filter((item) => {
      const status = getItemAvailability(item).status;
      if (statusFilter !== "all" && status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [menu, inventoryQuery, statusFilter]);

  const totalRevenuePaise = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.totalPaise, 0);

  async function updateSlot(
    slotId: string,
    patch: {
      breakName?: string;
      startTime?: string;
      endTime?: string;
      maxOrders?: number;
      isActive?: boolean;
    }
  ) {
    setBusySlotIds((prev) => ({ ...prev, [slotId]: true }));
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
        return false;
      }
      if (
        editingSlotId === slotId &&
        typeof patch.maxOrders === "number" &&
        patch.breakName === undefined
      ) {
        setEditMaxOrders(String(patch.maxOrders));
      }
      await refresh();
      return true;
    } catch {
      setSlotError("Network error while updating break slot.");
      return false;
    } finally {
      setBusySlotIds((prev) => {
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
    }
  }

  async function handleCreateSlot(e: React.FormEvent) {
    e.preventDefault();
    if (creatingSlot) return;
    setSlotError(null);
    if (newBreakName.trim().length < 2) {
      setSlotError("Enter a break name of at least 2 characters.");
      return;
    }
    if (!TIME_24H_REGEX.test(newStartTime) || !TIME_24H_REGEX.test(newEndTime)) {
      setSlotError("Enter valid 24-hour start and end times (HH:MM).");
      return;
    }
    if (newEndTime <= newStartTime) {
      setSlotError("Slot end time must be after start time.");
      return;
    }
    const parsedCap = Number(newMaxOrders);
    if (!Number.isInteger(parsedCap) || parsedCap < 1 || parsedCap > 200) {
      setSlotError("Max orders must be a whole number between 1 and 200.");
      return;
    }
    setCreatingSlot(true);
    try {
      const res = await fetch("/api/slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          breakName: newBreakName.trim(),
          startTime: newStartTime,
          endTime: newEndTime,
          maxOrders: parsedCap,
          isActive: true,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setSlotError(json.error ?? "Failed to create pickup slot.");
        return;
      }
      setNewBreakName("");
      await refresh();
    } catch {
      setSlotError("Network error while creating pickup slot.");
    } finally {
      setCreatingSlot(false);
    }
  }

  function startEditingSlot(slot: PickupSlot) {
    setEditingSlotId(slot.id);
    setEditBreakName(slot.breakName);
    setEditStartTime(slot.startTime);
    setEditEndTime(slot.endTime);
    setEditMaxOrders(String(slot.maxOrders));
    setSlotError(null);
  }

  async function handleAddMenuItem(e: React.FormEvent) {
    e.preventDefault();
    if (savingItem) return;
    setFeedback(null);

    const trimmedName = name.trim();
    const trimmedDesc = description.trim();
    const parsedPrice = Number(priceRupees);
    const parsedPrep = Number(prepTimeMins);
    const parsedStock = Number(dailyStock);

    if (trimmedName.length < 2) {
      setFeedback({ ok: false, text: "Item name must be at least 2 characters." });
      return;
    }
    if (trimmedDesc.length < 4) {
      setFeedback({
        ok: false,
        text: "Short description must be at least 4 characters.",
      });
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 5 || parsedPrice > 2000) {
      setFeedback({ ok: false, text: "Enter a price between ₹5 and ₹2000." });
      return;
    }
    if (!Number.isInteger(parsedPrep) || parsedPrep < 1 || parsedPrep > 45) {
      setFeedback({ ok: false, text: "Prep time must be 1–45 minutes." });
      return;
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 1 || parsedStock > 500) {
      setFeedback({ ok: false, text: "Daily stock must be 1–500 units." });
      return;
    }

    setSavingItem(true);

    try {
      const res = await fetch("/api/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          description: trimmedDesc,
          category,
          priceRupees: parsedPrice,
          prepTimeMins: parsedPrep,
          dailyStock: parsedStock,
          dietaryTag,
          isQuickGrab,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          ok: false,
          text: json.error ?? "Failed to add menu item.",
        });
        return;
      }

      setName("");
      setDescription("");
      setIsQuickGrab(false);
      setFeedback({
        ok: true,
        text: "Menu item added with live ₹ price tag!",
      });
      await refresh();
    } catch {
      setFeedback({
        ok: false,
        text: "Network error while adding menu item. Please try again.",
      });
    } finally {
      setSavingItem(false);
    }
  }

  async function updateMenuInventory(
    menuItemId: string,
    patch: { isAvailable?: boolean; dailyStock?: number }
  ) {
    setBusyMenuIds((prev) => ({ ...prev, [menuItemId]: true }));
    setInventoryError(null);
    try {
      const res = await fetch(`/api/menu/${menuItemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setInventoryError(err.error ?? "Failed to update menu inventory.");
        return;
      }
      await refresh();
    } catch {
      setInventoryError("Network error while updating menu inventory.");
    } finally {
      setBusyMenuIds((prev) => {
        const next = { ...prev };
        delete next[menuItemId];
        return next;
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 rounded-2xl bg-tiu-navy p-5 text-white shadow-sm">
        <Settings className="h-7 w-7 text-tiu-saffron shrink-0" aria-hidden="true" />
        <div>
          <h1 className="text-xl font-extrabold sm:text-2xl">
            {t.admin.title}
          </h1>
          <p className="text-xs text-slate-200 sm:text-sm">
            {t.admin.subtitle}
          </p>
        </div>
      </div>

      {/* Metrics Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-600">
            {t.admin.totalOrders}
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {orders.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-600">
            {t.admin.revenue}
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">
            {formatPricePaise(totalRevenuePaise)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-600">
            {t.admin.menuItems}
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {menu.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-600">
            {t.admin.crowdLevel}
          </div>
          <div className="mt-1 text-2xl font-extrabold text-tiu-blue">
            {data?.crowd.level
              ? t.crowd.levels[data.crowd.level] ?? data.crowd.level
              : "—"}
          </div>
        </div>
      </div>

      {/* Break Slot Capacity & Schedule Editor */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-tiu-blue shrink-0" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-slate-900">
            {t.admin.slotsHeading}
          </h2>
        </div>

        {/* Create New Break Slot */}
        <form
          noValidate
          onSubmit={handleCreateSlot}
          className="mb-5 grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-12"
        >
          <div className="sm:col-span-4">
            <label
              htmlFor="new-slot-break-name"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              {t.admin.breakName}
            </label>
            <input
              id="new-slot-break-name"
              type="text"
              required
              minLength={2}
              maxLength={50}
              value={newBreakName}
              onChange={(e) => setNewBreakName(e.target.value)}
              placeholder="e.g. Evening Lab Break"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900 placeholder:text-slate-500"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="new-slot-start"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              {t.admin.start}
            </label>
            <input
              id="new-slot-start"
              type="time"
              required
              value={newStartTime}
              onChange={(e) => setNewStartTime(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-900"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="new-slot-end"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              {t.admin.end}
            </label>
            <input
              id="new-slot-end"
              type="time"
              required
              value={newEndTime}
              onChange={(e) => setNewEndTime(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-900"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="new-slot-max-orders"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              {t.admin.maxOrders}
            </label>
            <input
              id="new-slot-max-orders"
              type="number"
              required
              min={1}
              max={200}
              value={newMaxOrders}
              onChange={(e) => setNewMaxOrders(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900"
            />
          </div>
          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={creatingSlot}
              className="min-h-[44px] w-full rounded-lg bg-tiu-navy px-3 text-xs font-extrabold text-white hover:bg-tiu-blue disabled:opacity-50"
            >
              {creatingSlot ? t.admin.addingSlot : t.admin.addSlot}
            </button>
          </div>
        </form>

        {slotError && (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-900"
          >
            {slotError}
          </div>
        )}

        <div className="space-y-2.5">
          {slots.map((slot) => {
            const isEditing = editingSlotId === slot.id;
            return (
              <div
                key={slot.id}
                className="space-y-2.5 rounded-xl border border-slate-200 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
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
                      disabled={Boolean(busySlotIds[slot.id])}
                      aria-label={`${isEditing ? "Cancel editing" : "Edit"} ${slot.breakName}`}
                      onClick={() =>
                        isEditing
                          ? setEditingSlotId(null)
                          : startEditingSlot(slot)
                      }
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      {isEditing ? t.admin.cancel : t.admin.edit}
                    </button>
                    <button
                      type="button"
                      disabled={
                        Boolean(busySlotIds[slot.id]) ||
                        slot.maxOrders - 5 < Math.max(1, slot.reservedCount)
                      }
                      aria-label={`Decrease max orders for ${slot.breakName} by 5`}
                      onClick={() =>
                        void updateSlot(slot.id, {
                          maxOrders: slot.maxOrders - 5,
                        })
                      }
                      className="min-h-[44px] rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-40"
                    >
                      -5 Cap
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busySlotIds[slot.id])}
                      aria-label={`Increase max orders for ${slot.breakName} by 5`}
                      onClick={() =>
                        void updateSlot(slot.id, {
                          maxOrders: slot.maxOrders + 5,
                        })
                      }
                      className="min-h-[44px] rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      +5 Cap
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busySlotIds[slot.id])}
                      aria-pressed={slot.isActive}
                      aria-label={`${slot.isActive ? "Pause" : "Activate"} ${slot.breakName}`}
                      onClick={() =>
                        void updateSlot(slot.id, { isActive: !slot.isActive })
                      }
                      className={`min-h-[44px] rounded-lg px-3.5 text-xs font-extrabold ${
                        slot.isActive
                          ? "bg-emerald-100 text-emerald-900 hover:bg-rose-100 hover:text-rose-900"
                          : "bg-rose-100 text-rose-900 hover:bg-emerald-100 hover:text-emerald-900"
                      }`}
                    >
                      {slot.isActive ? t.admin.active : t.admin.paused}
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-12">
                    <input
                      type="text"
                      maxLength={50}
                      aria-label="Edit break name"
                      value={editBreakName}
                      onChange={(e) => setEditBreakName(e.target.value)}
                      className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold sm:col-span-4"
                    />
                    <input
                      type="time"
                      aria-label="Edit start time"
                      value={editStartTime}
                      onChange={(e) => setEditStartTime(e.target.value)}
                      className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold sm:col-span-2"
                    />
                    <input
                      type="time"
                      aria-label="Edit end time"
                      value={editEndTime}
                      onChange={(e) => setEditEndTime(e.target.value)}
                      className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold sm:col-span-2"
                    />
                    <input
                      type="number"
                      min={Math.max(1, slot.reservedCount)}
                      max={200}
                      aria-label="Edit max orders"
                      value={editMaxOrders}
                      onChange={(e) => setEditMaxOrders(e.target.value)}
                      className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold sm:col-span-2"
                    />
                    <button
                      type="button"
                      disabled={Boolean(busySlotIds[slot.id])}
                      onClick={async () => {
                        const trimmedBreak = editBreakName.trim();
                        const parsedEditCap = Number(editMaxOrders);
                        if (trimmedBreak.length < 2) {
                          setSlotError(
                            "Enter a break name of at least 2 characters."
                          );
                          return;
                        }
                        if (
                          !TIME_24H_REGEX.test(editStartTime) ||
                          !TIME_24H_REGEX.test(editEndTime)
                        ) {
                          setSlotError(
                            "Enter valid 24-hour start and end times (HH:MM)."
                          );
                          return;
                        }
                        if (editEndTime <= editStartTime) {
                          setSlotError(
                            "Slot end time must be after start time."
                          );
                          return;
                        }
                        if (
                          !Number.isInteger(parsedEditCap) ||
                          parsedEditCap < Math.max(1, slot.reservedCount) ||
                          parsedEditCap > 200
                        ) {
                          setSlotError(
                            `Max orders must be between ${Math.max(1, slot.reservedCount)} and 200.`
                          );
                          return;
                        }
                        const ok = await updateSlot(slot.id, {
                          breakName: trimmedBreak,
                          startTime: editStartTime,
                          endTime: editEndTime,
                          maxOrders: parsedEditCap,
                        });
                        if (ok) setEditingSlotId(null);
                      }}
                      className="min-h-[38px] rounded-lg bg-emerald-600 px-3 text-xs font-extrabold text-white hover:bg-emerald-500 disabled:opacity-50 sm:col-span-2"
                    >
                      {t.admin.save}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Add Menu Item with Price Tag */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <PlusCircle className="h-5 w-5 text-tiu-blue shrink-0" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-slate-900">
            {t.admin.addItemHeading}
          </h2>
        </div>

        <form
          noValidate
          onSubmit={handleAddMenuItem}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <div>
            <label
              htmlFor="admin-item-name"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              {t.admin.itemName}
            </label>
            <input
              id="admin-item-name"
              type="text"
              required
              minLength={2}
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aloo Paratha Combo"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-500"
            />
          </div>

          <div>
            <label
              htmlFor="admin-item-price"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              {t.admin.priceRupees}
            </label>
            <input
              id="admin-item-price"
              type="number"
              required
              min={5}
              max={2000}
              step="0.01"
              value={priceRupees}
              onChange={(e) => setPriceRupees(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="admin-item-desc"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              {t.admin.shortDesc}
            </label>
            <input
              id="admin-item-desc"
              type="text"
              required
              minLength={4}
              maxLength={160}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Served hot with curd and pickle."
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-500"
            />
          </div>

          <div>
            <label
              htmlFor="admin-item-category"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              {t.admin.category}
            </label>
            <select
              id="admin-item-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as MenuCategory)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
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
            <label
              htmlFor="admin-item-dietary"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              {t.admin.dietaryTag}
            </label>
            <select
              id="admin-item-dietary"
              value={dietaryTag}
              onChange={(e) => setDietaryTag(e.target.value as DietaryTag)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value="veg">{t.home.dietVeg}</option>
              <option value="vegan">{t.home.dietVegan}</option>
              <option value="non_veg">{t.home.dietNonVeg}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-item-prep"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              {t.admin.prepTime}
            </label>
            <input
              id="admin-item-prep"
              type="number"
              required
              min={1}
              max={45}
              value={prepTimeMins}
              onChange={(e) => setPrepTimeMins(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="admin-item-stock"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              {t.admin.dailyStock}
            </label>
            <input
              id="admin-item-stock"
              type="number"
              required
              min={1}
              max={500}
              value={dailyStock}
              onChange={(e) => setDailyStock(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900"
            />
          </div>

          <label
            htmlFor="admin-item-quickgrab"
            className="flex min-h-[44px] items-center gap-2 text-sm font-semibold text-slate-800 sm:col-span-2"
          >
            <input
              id="admin-item-quickgrab"
              type="checkbox"
              checked={isQuickGrab}
              onChange={(e) => setIsQuickGrab(e.target.checked)}
              className="h-5 w-5 rounded border-slate-300"
            />
            {t.admin.quickGrabCheck}
          </label>

          {feedback && (
            <div
              role={feedback.ok ? "status" : "alert"}
              aria-live="polite"
              className={`rounded-xl border px-3 py-2 text-xs font-bold sm:col-span-2 ${
                feedback.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-rose-200 bg-rose-50 text-rose-900"
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={savingItem}
              className="min-h-[44px] rounded-xl bg-tiu-saffron px-5 text-sm font-extrabold text-tiu-navy hover:bg-amber-400 disabled:opacity-60"
            >
              {savingItem ? t.admin.addingItemBtn : t.admin.addItemBtn}
            </button>
          </div>
        </form>
      </section>

      {/* Live Menu Inventory & Availability Control */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Package className="h-4 w-4 text-tiu-blue shrink-0" aria-hidden="true" />
              {t.admin.inventoryHeading}
            </h2>
            <p className="text-xs text-slate-600">
              {t.admin.inventorySubtitle}
            </p>
          </div>

          <div
            role="group"
            aria-label={t.admin.inventoryHeading}
            className="flex flex-wrap gap-1.5 text-xs font-bold"
          >
            {(
              [
                {
                  id: "all",
                  label: `${t.home.dietAll} (${inventoryStats.total})`,
                  activeClass: "bg-tiu-navy text-white",
                },
                {
                  id: "available",
                  label: `${t.card.available} (${inventoryStats.available})`,
                  activeClass: "bg-emerald-700 text-white",
                },
                {
                  id: "limited_stock",
                  label: `${t.card.limitedStock} (${inventoryStats.limited})`,
                  activeClass: "bg-amber-700 text-white",
                },
                {
                  id: "sold_out",
                  label: `${t.card.soldOut} (${inventoryStats.soldOut})`,
                  activeClass: "bg-rose-700 text-white",
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={statusFilter === tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[44px] rounded-full px-3.5 transition ${
                  statusFilter === tab.id
                    ? tab.activeClass
                    : "border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative mt-4">
          <label htmlFor="admin-inventory-search" className="sr-only">
            {t.admin.searchInventory}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          />
          <input
            id="admin-inventory-search"
            type="search"
            value={inventoryQuery}
            onChange={(e) => setInventoryQuery(e.target.value)}
            placeholder={t.admin.searchInventory}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-tiu-navy"
          />
        </div>

        {inventoryError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-900"
          >
            {inventoryError}
          </div>
        )}

        <div className="mt-4 divide-y divide-slate-100">
          {filteredInventory.map((item) => {
            const availability = getItemAvailability(item);
            const busy = Boolean(busyMenuIds[item.id]);
            const adjustStock = (delta: number) => {
              const nextStock = Math.min(
                500,
                Math.max(0, item.dailyStock + delta)
              );
              void updateMenuInventory(item.id, {
                dailyStock: nextStock,
                isAvailable: nextStock > 0,
              });
            };
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">
                      {item.name}
                    </span>
                    <AvailabilityBadge item={item} showStockCount compact />
                  </div>
                  <div className="text-xs text-slate-500">
                    {item.category} • {formatPricePaise(item.pricePaise)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-bold">
                    <button
                      type="button"
                      disabled={busy || item.dailyStock <= 0}
                      aria-label={`Decrease stock of ${item.name} by 5`}
                      onClick={() => adjustStock(-5)}
                      className="min-h-[40px] min-w-[36px] rounded-lg px-2 text-slate-800 hover:bg-slate-200 disabled:opacity-40"
                    >
                      -5
                    </button>
                    <button
                      type="button"
                      disabled={busy || item.dailyStock <= 0}
                      aria-label={`Decrease stock of ${item.name} by 1`}
                      onClick={() => adjustStock(-1)}
                      className="min-h-[40px] min-w-[36px] rounded-lg px-2 text-slate-800 hover:bg-slate-200 disabled:opacity-40"
                    >
                      -1
                    </button>
                    <span
                      aria-label={`${item.dailyStock} units in stock for ${item.name}`}
                      className="min-w-[44px] text-center font-extrabold text-slate-900"
                    >
                      {item.dailyStock}
                    </span>
                    <button
                      type="button"
                      disabled={busy || item.dailyStock >= 500}
                      aria-label={`Increase stock of ${item.name} by 1`}
                      onClick={() => adjustStock(1)}
                      className="min-h-[40px] min-w-[36px] rounded-lg px-2 text-slate-800 hover:bg-slate-200 disabled:opacity-40"
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      disabled={busy || item.dailyStock >= 500}
                      aria-label={`Increase stock of ${item.name} by 5`}
                      onClick={() => adjustStock(5)}
                      className="min-h-[40px] min-w-[36px] rounded-lg px-2 text-slate-800 hover:bg-slate-200 disabled:opacity-40"
                    >
                      +5
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`${availability.canOrder ? "Mark Sold Out" : "Restock +20"} for ${item.name}`}
                    onClick={() =>
                      void updateMenuInventory(
                        item.id,
                        availability.canOrder
                          ? { isAvailable: false, dailyStock: 0 }
                          : {
                              isAvailable: true,
                              dailyStock: Math.max(20, item.dailyStock),
                            }
                      )
                    }
                    className={`min-h-[44px] rounded-xl px-3.5 text-xs font-extrabold transition disabled:opacity-50 ${
                      availability.canOrder
                        ? "bg-rose-100 text-rose-900 hover:bg-rose-200"
                        : "bg-emerald-100 text-emerald-900 hover:bg-emerald-200"
                    }`}
                  >
                    {availability.canOrder ? t.kitchen.markSoldOut : t.kitchen.restock}
                  </button>
                </div>
              </div>
            );
          })}
          {filteredInventory.length === 0 && (
            <p className="py-6 text-center text-xs font-semibold text-slate-500">
              {t.admin.noMatches}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
