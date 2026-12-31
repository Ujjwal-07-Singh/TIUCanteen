"use client";

import { useMemo, useState } from "react";
import {
  ChefHat,
  CheckCircle2,
  Clock,
  Flame,
  PackageCheck,
  Zap,
} from "lucide-react";
import { AvailabilityBadge } from "@/components/AvailabilityBadge";
import { useLanguage } from "@/components/LanguageContext";
import { StaffQrScanner } from "@/components/StaffQrScanner";
import { getItemAvailability } from "@/lib/availability";
import { computeBatchPrepSummary } from "@/lib/crowd";
import { formatPricePaise } from "@/lib/pricing";
import { useCanteenStream } from "@/lib/useCanteenStream";
import type { OrderStatus } from "@/types/canteen";

const NEXT_STATUS: Partial<
  Record<OrderStatus, { next: OrderStatus; label: string; style: string }>
> = {
  pending: {
    next: "preparing",
    label: "Start Preparing",
    style: "bg-amber-500 text-slate-950 hover:bg-amber-400",
  },
  preparing: {
    next: "ready",
    label: "Mark Ready",
    style: "bg-emerald-600 text-white hover:bg-emerald-500",
  },
  ready: {
    next: "completed",
    label: "Mark Completed",
    style: "bg-tiu-navy text-white hover:bg-tiu-blue",
  },
};

export default function KitchenDashboardPage() {
  const { t } = useLanguage();
  const { data, loading, refresh } = useCanteenStream();
  const [busyOrderIds, setBusyOrderIds] = useState<Record<string, boolean>>({});
  const [busyMenuIds, setBusyMenuIds] = useState<Record<string, boolean>>({});
  const [actionError, setActionError] = useState<string | null>(null);

  const slots = useMemo(() => data?.slots ?? [], [data?.slots]);
  const orders = useMemo(() => data?.orders ?? [], [data?.orders]);
  const menu = useMemo(() => data?.menu ?? [], [data?.menu]);

  const batchSummary = useMemo(
    () => computeBatchPrepSummary(slots, orders),
    [slots, orders]
  );

  const activeOrdersBySlot = useMemo(() => {
    const slotMap = new Map(slots.map((s) => [s.id, s]));
    const groups = new Map<
      string,
      { label: string; breakName: string; orders: typeof orders }
    >();

    for (const order of orders) {
      if (
        order.status === "picked_up" ||
        order.status === "completed" ||
        order.status === "cancelled"
      ) {
        continue;
      }
      const existing = groups.get(order.slotId);
      if (existing) {
        existing.orders.push(order);
      } else {
        const slot = slotMap.get(order.slotId);
        groups.set(order.slotId, {
          label: slot?.label ?? order.slotLabel,
          breakName: slot?.breakName ?? "Break Slot",
          orders: [order],
        });
      }
    }
    return Array.from(groups.entries())
      .map(([slotId, group]) => [
        slotId,
        {
          ...group,
          orders: [...group.orders].sort(
            (a, b) =>
              new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          ),
        },
      ] as const)
      .sort(([slotIdA], [slotIdB]) => {
        const slotA = slotMap.get(slotIdA);
        const slotB = slotMap.get(slotIdB);
        const startA = slotA?.startTime ?? slotIdA;
        const startB = slotB?.startTime ?? slotIdB;
        const byStart = startA.localeCompare(startB);
        if (byStart !== 0) return byStart;
        return (slotA?.endTime ?? "").localeCompare(slotB?.endTime ?? "");
      });
  }, [slots, orders]);

  async function transitionOrder(orderId: string, status: OrderStatus) {
    setBusyOrderIds((prev) => ({ ...prev, [orderId]: true }));
    setActionError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setActionError(err.error ?? "Failed to update order status.");
        return;
      }
      await refresh();
    } catch {
      setActionError("Network error while updating order status.");
    } finally {
      setBusyOrderIds((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
    }
  }

  async function toggleStock(
    menuItemId: string,
    currentlyAvailable: boolean,
    currentStock: number
  ) {
    setBusyMenuIds((prev) => ({ ...prev, [menuItemId]: true }));
    setActionError(null);
    try {
      const patch = currentlyAvailable
        ? { isAvailable: false, dailyStock: 0 }
        : { isAvailable: true, dailyStock: Math.max(20, currentStock) };
      const res = await fetch(`/api/menu/${menuItemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setActionError(err.error ?? "Failed to update item availability.");
        return;
      }
      await refresh();
    } catch {
      setActionError("Network error while updating item availability.");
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-tiu-navy p-5 text-white shadow-sm">
        <div className="flex items-center gap-3">
          <ChefHat className="h-7 w-7 text-tiu-saffron shrink-0" aria-hidden="true" />
          <div>
            <h1 className="text-xl font-extrabold sm:text-2xl">
              {t.kitchen.title}
            </h1>
            <p className="text-xs text-slate-200 sm:text-sm">
              {t.kitchen.subtitle}
            </p>
          </div>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-900"
        >
          {actionError}
        </div>
      )}

      <StaffQrScanner onVerified={refresh} />

      {loading && !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          {t.kitchen.loading}
        </div>
      ) : (
        <>
          {/* Batch Prep Summary */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-amber-600 shrink-0" aria-hidden="true" />
              <h2 className="text-lg font-extrabold text-slate-900">
                {t.kitchen.batchHeading}
              </h2>
            </div>

            {batchSummary.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                {t.kitchen.caughtUp}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {batchSummary.map((batch) => (
                  <div
                    key={batch.slotId}
                    className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-extrabold text-slate-900">
                          {batch.slotLabel}
                        </div>
                        <div className="text-xs font-medium text-slate-600">
                          {batch.breakName}
                        </div>
                      </div>
                      <span className="rounded-full bg-amber-200 px-3 py-1 text-xs font-bold text-amber-950">
                        {batch.pendingOrdersCount} {t.kitchen.activeOrdersLabel}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {batch.items.map((item) => (
                        <span
                          key={item.menuItemId}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-900"
                        >
                          <span className="rounded bg-tiu-navy px-1.5 py-0.5 text-white">
                            {item.totalQuantity}×
                          </span>
                          <span>{item.name}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Slot-Grouped Order Queue */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-tiu-blue shrink-0" aria-hidden="true" />
              <h2 className="text-lg font-extrabold text-slate-900">
                {t.kitchen.queueHeading}
              </h2>
            </div>

            {activeOrdersBySlot.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                {t.kitchen.noActiveOrders}
              </div>
            ) : (
              activeOrdersBySlot.map(([slotId, group]) => (
                <div
                  key={slotId}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div className="font-extrabold text-slate-900">
                      {group.label}{" "}
                      <span className="text-xs font-medium text-slate-600">
                        • {group.breakName}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-slate-600">
                      {group.orders.length} {t.kitchen.ordersWord}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {group.orders.map((order) => {
                      const action = NEXT_STATUS[order.status];
                      const actionLabel =
                        order.status === "pending"
                          ? t.kitchen.startPreparing
                          : order.status === "preparing"
                            ? t.kitchen.markReady
                            : t.kitchen.markCompleted;
                      return (
                        <div
                          key={order.id}
                          className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                            order.status === "ready"
                              ? "border-emerald-300 bg-emerald-50/50"
                              : order.status === "preparing"
                                ? "border-amber-300 bg-amber-50/40"
                                : "border-slate-200 bg-slate-50/50"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="rounded-lg bg-tiu-navy px-2.5 py-1 text-sm font-black text-white">
                                  {order.tokenCode}
                                </span>
                                {order.isExpress && (
                                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                                    <Zap className="h-3 w-3" aria-hidden="true" />
                                    Express
                                  </span>
                                )}
                              </div>
                              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold uppercase text-slate-800 ring-1 ring-slate-300">
                                {order.status === "ready" ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                                ) : order.status === "preparing" ? (
                                  <Flame className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                                ) : (
                                  <Clock className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                                )}
                                <span>
                                  {t.orders.statusLabels[order.status]}
                                </span>
                              </span>
                            </div>

                            <div className="mt-2 text-xs font-bold text-slate-800">
                              {order.studentName} ({order.studentId})
                            </div>

                            <ul className="mt-2 space-y-1 text-xs text-slate-700">
                              {order.items.map((i) => (
                                <li key={i.id}>
                                  <strong>{i.quantity}×</strong> {i.name}
                                </li>
                              ))}
                            </ul>
                          </div>

                          {action && (
                            <button
                              type="button"
                              disabled={Boolean(busyOrderIds[order.id])}
                              onClick={() =>
                                transitionOrder(order.id, action.next)
                              }
                              className={`mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition disabled:opacity-60 ${action.style}`}
                            >
                              {order.status === "ready" ? (
                                <PackageCheck className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              )}
                              {actionLabel}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </section>

          {/* Instant Stock / Sold Out Toggles */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-extrabold text-slate-900">
              {t.kitchen.availabilityHeading}
            </h2>
            <p className="mb-4 text-xs text-slate-600">
              {t.kitchen.availabilitySubtitle}
            </p>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {menu.map((item) => {
                const availability = getItemAvailability(item);
                const available = availability.canOrder;
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                      availability.status === "sold_out"
                        ? "border-rose-200 bg-rose-50/40"
                        : availability.isLimited
                          ? "border-amber-300 bg-amber-50/40"
                          : "border-slate-200"
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="truncate text-sm font-bold text-slate-900">
                        {item.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span>{formatPricePaise(item.pricePaise)}</span>
                        <AvailabilityBadge item={item} showStockCount compact />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={Boolean(busyMenuIds[item.id])}
                      aria-label={`${available ? t.kitchen.markSoldOut : t.kitchen.restock} — ${item.name}`}
                      onClick={() =>
                        toggleStock(item.id, available, item.dailyStock)
                      }
                      className={`min-h-[44px] shrink-0 rounded-xl px-3.5 text-xs font-extrabold transition ${
                        available
                          ? "bg-emerald-100 text-emerald-900 hover:bg-rose-100 hover:text-rose-900"
                          : "bg-rose-100 text-rose-900 hover:bg-emerald-100 hover:text-emerald-900"
                      }`}
                    >
                      {available ? t.kitchen.markSoldOut : t.kitchen.restock}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
