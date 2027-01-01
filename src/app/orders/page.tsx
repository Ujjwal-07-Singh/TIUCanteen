"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  RotateCcw,
  Search,
  Sparkles,
  Ticket,
  XCircle,
} from "lucide-react";
import { useCart } from "@/components/CartContext";
import { useLanguage } from "@/components/LanguageContext";
import { SlotCountdown } from "@/components/SlotCountdown";
import { formatPricePaise } from "@/lib/pricing";
import { useCanteenStream } from "@/lib/useCanteenStream";
import type { Order } from "@/types/canteen";

const STATUS_META: Record<
  Order["status"],
  { classes: string; label: string; icon: typeof Clock }
> = {
  pending: {
    classes: "bg-sky-100 text-sky-900",
    label: "Slot Reserved",
    icon: Clock,
  },
  preparing: {
    classes: "bg-amber-100 text-amber-900",
    label: "Preparing",
    icon: Flame,
  },
  ready: {
    classes: "bg-emerald-700 text-white",
    label: "Ready for Pickup",
    icon: Sparkles,
  },
  picked_up: {
    classes: "bg-slate-200 text-slate-800",
    label: "Completed",
    icon: CheckCircle2,
  },
  completed: {
    classes: "bg-emerald-100 text-emerald-900",
    label: "Completed",
    icon: CheckCircle2,
  },
  cancelled: {
    classes: "bg-rose-100 text-rose-900",
    label: "Cancelled",
    icon: XCircle,
  },
};

export default function OrdersWalletPage() {
  const { t } = useLanguage();
  const { data, refresh } = useCanteenStream();
  const {
    recentOrders,
    studentId,
    savePlacedOrder,
    reconcileRecentOrders,
    replaceCartWithOrder,
    openDrawer,
  } = useCart();

  useEffect(() => {
    if (data?.orders) {
      reconcileRecentOrders(data.orders);
    }
  }, [data?.orders, reconcileRecentOrders]);

  const [lookupId, setLookupId] = useState(studentId);
  const syncedStudentIdRef = useRef(false);
  const [lookupResults, setLookupResults] = useState<Order[] | null>(null);
  const [lastSearchedId, setLastSearchedId] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cancellingIds, setCancellingIds] = useState<Record<string, boolean>>({});
  const lookupControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      lookupControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!syncedStudentIdRef.current && studentId) {
      syncedStudentIdRef.current = true;
      setLookupId((prev) => prev || studentId);
    }
  }, [studentId]);

  const liveById = useMemo(
    () => new Map((data?.orders ?? []).map((o) => [o.id, o])),
    [data?.orders]
  );

  const combinedOrders = useMemo(() => {
    const map = new Map<string, Order>();
    for (const saved of recentOrders) {
      map.set(saved.id, liveById.get(saved.id) ?? saved);
    }
    for (const found of lookupResults ?? []) {
      map.set(found.id, liveById.get(found.id) ?? found);
    }
    return Array.from(map.values()).sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [recentOrders, lookupResults, liveById]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = lookupId.trim().toUpperCase();
    if (!cleaned) {
      setErrorMsg(t.orders.emptyLookupError);
      return;
    }

    lookupControllerRef.current?.abort();
    const controller = new AbortController();
    lookupControllerRef.current = controller;

    setSearching(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/orders?studentId=${encodeURIComponent(cleaned)}`,
        { cache: "no-store", signal: controller.signal }
      );
      const json = (await res.json()) as { orders?: Order[]; error?: string };
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setErrorMsg(json.error ?? "Unable to search orders.");
        return;
      }
      setLookupResults(json.orders ?? []);
      setLastSearchedId(cleaned);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setErrorMsg("Network error while looking up orders.");
    } finally {
      if (lookupControllerRef.current === controller) {
        setSearching(false);
      }
    }
  }

  async function handleCancel(orderId: string) {
    setCancellingIds((prev) => ({ ...prev, [orderId]: true }));
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok || !json.order) {
        setErrorMsg(json.error ?? "Could not cancel order.");
        return;
      }
      if (recentOrders.some((o) => o.id === json.order!.id)) {
        savePlacedOrder(json.order);
      }
      setLookupResults((prev) =>
        prev
          ? prev.map((o) => (o.id === json.order!.id ? json.order! : o))
          : prev
      );
      await refresh();
    } catch {
      setErrorMsg("Network error while cancelling order.");
    } finally {
      setCancellingIds((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {t.orders.walletTitle}
          </h1>
          <p className="text-xs text-slate-600 sm:text-sm">
            {t.orders.walletSubtitle}
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center rounded-xl bg-tiu-navy px-4 text-xs font-bold text-white hover:bg-tiu-blue"
        >
          {t.orders.newOrder}
        </Link>
      </div>

      {/* Find by Roll ID */}
      <form
        noValidate
        onSubmit={handleLookup}
        className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row"
      >
        <div className="relative flex-1">
          <label htmlFor="lookup-roll-id" className="sr-only">
            {t.orders.lookupPlaceholder}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          />
          <input
            id="lookup-roll-id"
            type="text"
            value={lookupId}
            aria-invalid={Boolean(errorMsg && !lookupId.trim())}
            onChange={(e) => {
              setLookupId(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder={t.orders.lookupPlaceholder}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 pl-9 pr-3 text-sm uppercase text-slate-900 placeholder:text-slate-500 focus:border-tiu-navy"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="min-h-[44px] rounded-xl bg-tiu-saffron px-5 text-xs font-extrabold text-tiu-navy hover:bg-amber-400 disabled:opacity-60"
        >
          {searching ? t.orders.searching : t.orders.findTokens}
        </button>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-900"
        >
          {errorMsg}
        </div>
      )}

      {lookupResults !== null && lookupResults.length === 0 && lastSearchedId && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950"
        >
          <span>{t.orders.noOrdersForId(lastSearchedId)}</span>
          <button
            type="button"
            onClick={() => {
              setLookupResults(null);
              setLastSearchedId(null);
            }}
            className="font-extrabold underline"
          >
            {t.orders.clearSearch}
          </button>
        </div>
      )}

      {combinedOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            {t.orders.noSavedTitle}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {t.orders.noSavedHint}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {combinedOrders.map((order) => {
            const canCancel =
              order.status === "pending" || order.status === "preparing";
            const statusMeta = STATUS_META[order.status] ?? STATUS_META.pending;
            const StatusIcon = statusMeta.icon;
            const statusLabel =
              t.orders.statusLabels[order.status] ?? statusMeta.label;

            return (
              <div
                key={order.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-xl bg-tiu-navy px-3 py-1 text-base font-black text-white">
                      {order.tokenCode}
                    </span>
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">
                        {order.studentName} ({order.studentId})
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{order.slotLabel}</span>
                        {order.status !== "picked_up" &&
                          order.status !== "completed" &&
                          order.status !== "cancelled" && (
                            <SlotCountdown slotLabel={order.slotLabel} compact />
                          )}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold uppercase ${statusMeta.classes}`}
                  >
                    <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{statusLabel}</span>
                  </span>
                </div>

                <div className="mt-3 text-xs text-slate-700">
                  {order.items
                    .map((i) => `${i.quantity}× ${i.name}`)
                    .join(" • ")}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="text-sm font-extrabold text-slate-900">
                    {formatPricePaise(order.totalPaise)}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    {canCancel && (
                      <button
                        type="button"
                        disabled={Boolean(cancellingIds[order.id])}
                        onClick={() => handleCancel(order.id)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-900 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        {cancellingIds[order.id]
                          ? t.orders.cancelling
                          : t.orders.cancel}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={!data?.menu?.length}
                      onClick={() => {
                        setErrorMsg(null);
                        if (!replaceCartWithOrder(order, data?.menu ?? [])) {
                          setErrorMsg(t.orders.soldOutReorder);
                          return;
                        }
                        openDrawer();
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-xs font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.orders.reorder}
                    </button>

                    <Link
                      href={`/orders/${order.id}`}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-tiu-navy px-4 text-xs font-bold text-white hover:bg-tiu-blue"
                    >
                      {t.orders.openPass}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
