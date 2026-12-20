"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Clock,
  RotateCcw,
  Search,
  Ticket,
  XCircle,
} from "lucide-react";
import { useCart } from "@/components/CartContext";
import { SlotCountdown } from "@/components/SlotCountdown";
import { formatPricePaise } from "@/lib/pricing";
import { useCanteenStream } from "@/lib/useCanteenStream";
import type { Order } from "@/types/canteen";

const STATUS_BADGES: Record<Order["status"], string> = {
  pending: "bg-sky-100 text-sky-900",
  preparing: "bg-amber-100 text-amber-900",
  ready: "bg-emerald-600 text-white",
  picked_up: "bg-slate-200 text-slate-700",
  completed: "bg-emerald-100 text-emerald-900",
  cancelled: "bg-rose-100 text-rose-800",
};

export default function OrdersWalletPage() {
  const { data, refresh } = useCanteenStream();
  const {
    recentOrders,
    studentId,
    savePlacedOrder,
    replaceCartWithOrder,
    openDrawer,
  } = useCart();

  const [lookupId, setLookupId] = useState(studentId);
  const [lookupResults, setLookupResults] = useState<Order[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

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
    if (!cleaned) return;

    setSearching(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/orders?studentId=${encodeURIComponent(cleaned)}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as { orders?: Order[]; error?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Unable to search orders.");
        return;
      }
      setLookupResults(json.orders ?? []);
      for (const ord of json.orders ?? []) {
        savePlacedOrder(ord);
      }
    } catch {
      setErrorMsg("Network error while looking up orders.");
    } finally {
      setSearching(false);
    }
  }

  async function handleCancel(orderId: string) {
    setCancellingId(orderId);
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
      savePlacedOrder(json.order);
      await refresh();
    } catch {
      setErrorMsg("Network error while cancelling order.");
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            My Order Tokens &amp; Pass Wallet
          </h1>
          <p className="text-xs text-slate-600 sm:text-sm">
            Track active tokens, cancel before prep if plans change, or reorder
            in one tap.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center rounded-xl bg-tiu-navy px-4 text-xs font-bold text-white hover:bg-tiu-blue"
        >
          + New Order
        </Link>
      </div>

      {/* Find by Roll ID */}
      <form
        onSubmit={handleLookup}
        className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={lookupId}
            onChange={(e) => setLookupId(e.target.value)}
            placeholder="Find orders by TIU Roll ID (e.g. TIU24CSE042)"
            className="min-h-[42px] w-full rounded-xl border border-slate-300 pl-9 pr-3 text-sm uppercase outline-none focus:border-tiu-navy"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="min-h-[42px] rounded-xl bg-tiu-saffron px-5 text-xs font-extrabold text-tiu-navy hover:bg-amber-400 disabled:opacity-60"
        >
          {searching ? "Searching..." : "Find My Tokens"}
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

      {combinedOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            No saved order tokens yet
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Pre-order from the menu or enter your TIU Roll ID above to pull up a
            live pass.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {combinedOrders.map((order) => {
            const canCancel =
              order.status === "pending" || order.status === "preparing";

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
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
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
                    className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase ${
                      STATUS_BADGES[order.status]
                    }`}
                  >
                    {order.status === "picked_up"
                      ? "Completed"
                      : order.status.replace("_", " ")}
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
                        disabled={cancellingId === order.id}
                        onClick={() => handleCancel(order.id)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        {cancellingId === order.id ? "Cancelling..." : "Cancel"}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={!data?.menu?.length}
                      onClick={() => {
                        setErrorMsg(null);
                        if (!replaceCartWithOrder(order, data?.menu ?? [])) {
                          setErrorMsg(
                            "Items from that order are currently sold out."
                          );
                          return;
                        }
                        openDrawer();
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reorder
                    </button>

                    <Link
                      href={`/orders/${order.id}`}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-tiu-navy px-3.5 text-xs font-bold text-white hover:bg-tiu-blue"
                    >
                      Open Pass
                      <ArrowRight className="h-3.5 w-3.5" />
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
