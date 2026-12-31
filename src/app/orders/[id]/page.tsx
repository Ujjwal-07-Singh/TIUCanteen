"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Flame,
  Monitor,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useCart } from "@/components/CartContext";
import { useLanguage } from "@/components/LanguageContext";
import { SlotCountdown } from "@/components/SlotCountdown";
import { TokenBadge } from "@/components/TokenBadge";
import { formatPricePaise } from "@/lib/pricing";
import type { Order, OrderStatus } from "@/types/canteen";

const STEPS: Array<{ status: OrderStatus; label: string }> = [
  { status: "pending", label: "Slot Reserved" },
  { status: "preparing", label: "Preparing" },
  { status: "ready", label: "Ready for Pickup" },
  { status: "completed", label: "Completed" },
];

export default function OrderTrackerPage() {
  const { t } = useLanguage();
  const params = useParams<{ id: string }>();
  const orderId = params.id;
  const { getSavedOrder, savePlacedOrder, removeSavedOrder } = useCart();

  const [order, setOrder] = useState<Order | null>(() => getSavedOrder(orderId));
  const [loading, setLoading] = useState(true);
  const notFoundRef = useRef(false);

  useEffect(() => {
    if (notFoundRef.current) return;
    const cached = getSavedOrder(orderId);
    setOrder((prev) => (prev?.id === orderId ? prev : cached));
  }, [orderId, getSavedOrder]);

  useEffect(() => {
    notFoundRef.current = false;
    setLoading(true);
    let active = true;
    let timer: ReturnType<typeof setInterval> | null = null;
    const controller = new AbortController();

    async function fetchOrder() {
      try {
        const res = await fetch(`/api/orders/${orderId}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.ok) {
          const payload = (await res.json()) as { order: Order };
          if (active) {
            notFoundRef.current = false;
            setOrder(payload.order);
            savePlacedOrder(payload.order);
            // Stop polling once the order reaches a terminal state.
            if (
              payload.order.status === "completed" ||
              payload.order.status === "picked_up" ||
              payload.order.status === "cancelled"
            ) {
              if (timer) clearInterval(timer);
            }
          }
        } else if (res.status === 404) {
          notFoundRef.current = true;
          removeSavedOrder(orderId);
          if (active) {
            setOrder(null);
          }
          if (timer) clearInterval(timer);
        }
      } catch {
        // Keep locally cached order on flaky network
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchOrder();
    timer = setInterval(() => {
      void fetchOrder();
    }, 5000);

    return () => {
      active = false;
      controller.abort();
      if (timer) clearInterval(timer);
    };
  }, [orderId, savePlacedOrder, removeSavedOrder]);

  if (loading && !order) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        {t.orders.loadingPass}
      </div>
    );
  }

  if (!order) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-bold text-slate-900">
          {t.orders.notFoundTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {t.orders.notFoundHint}
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-tiu-navy px-4 text-sm font-bold text-white"
        >
          {t.orders.backToMenu}
        </Link>
      </div>
    );
  }

  const effectiveStatus: OrderStatus =
    order.status === "picked_up" ? "completed" : order.status;
  const currentStepIdx = STEPS.findIndex((s) => s.status === effectiveStatus);
  const isReady = order.status === "ready";
  const isCompleted =
    order.status === "completed" || order.status === "picked_up";
  const isCancelled = order.status === "cancelled";

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/orders"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-tiu-blue hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {t.orders.allMyOrders}
        </Link>
        <Link
          href="/display"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
        >
          <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
          {t.orders.openKioskDisplay}
        </Link>
      </div>

      {/* Live Status Banner */}
      <div
        role="status"
        aria-live="polite"
        className={`rounded-2xl border p-4 ${
          isCancelled
            ? "border-rose-300 bg-rose-50 text-rose-950"
            : isReady
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : order.status === "preparing"
                ? "border-amber-300 bg-amber-50 text-amber-950"
                : "border-sky-200 bg-sky-50 text-sky-950"
        }`}
      >
        <div className="flex items-center gap-2.5 text-sm font-extrabold sm:text-base">
          {isCancelled ? (
            <XCircle className="h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
          ) : isReady ? (
            <Sparkles className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          ) : isCompleted ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          ) : order.status === "preparing" ? (
            <Flame className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          ) : (
            <Clock className="h-5 w-5 shrink-0 text-sky-700" aria-hidden="true" />
          )}
          <span>
            {isCancelled
              ? t.orders.banners.cancelled(order.tokenCode)
              : isReady
                ? t.orders.banners.ready(order.tokenCode, order.isExpress)
                : order.status === "preparing"
                  ? t.orders.banners.preparing
                  : isCompleted
                    ? t.orders.banners.completed
                    : t.orders.banners.confirmed(order.slotLabel)}
          </span>
        </div>
      </div>

      {!isCancelled && (
        <>
          <TokenBadge
            tokenCode={order.tokenCode}
            isExpress={order.isExpress}
            qrToken={order.qrToken}
          />

          {/* Progress Stepper */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-tiu-blue" aria-hidden="true" />
                  {t.orders.pickupWindow} {order.slotLabel}
                </span>
                {!isCompleted && (
                  <SlotCountdown slotLabel={order.slotLabel} />
                )}
              </div>
              <span>
                {t.orders.estPrep} ~{order.estimatedWaitMins} min
              </span>
            </div>

            <ol
              aria-label="Order preparation progress"
              className="grid grid-cols-4 gap-2"
            >
              {STEPS.map((step, idx) => {
                const reached = currentStepIdx >= idx;
                const isCurrent = currentStepIdx === idx;
                const stepLabel =
                  t.orders.statusLabels[step.status] ?? step.label;
                return (
                  <li
                    key={step.status}
                    aria-current={isCurrent ? "step" : undefined}
                    className="flex flex-col items-center"
                  >
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                        reached
                          ? step.status === "ready"
                            ? "bg-emerald-700 text-white"
                            : "bg-tiu-navy text-white"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {reached ? (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        idx + 1
                      )}
                    </div>
                    <span
                      className={`mt-1.5 text-center text-xs font-bold ${
                        reached ? "text-slate-900" : "text-slate-600"
                      }`}
                    >
                      {stepLabel}
                      <span className="sr-only">
                        {isCurrent
                          ? " (Current status)"
                          : reached
                            ? " (Completed)"
                            : " (Upcoming)"}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      )}

      {/* Receipt */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <div className="text-sm font-extrabold text-slate-900">
              {order.studentName}
            </div>
            <div className="text-xs font-semibold text-slate-600">
              ID: {order.studentId}
            </div>
          </div>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold capitalize text-slate-700">
            {order.paymentMethod.replace("_", " ")}
          </span>
        </div>

        <div className="divide-y divide-slate-100 py-2">
          {order.items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between py-2 text-sm"
            >
              <span>
                <strong className="text-slate-900">{item.quantity}×</strong>{" "}
                {item.name}
              </span>
              <span className="font-bold text-slate-900">
                {formatPricePaise(item.unitPricePaise * item.quantity)}
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-slate-900">
          <span>{t.orders.totalPaid}</span>
          <span>{formatPricePaise(order.totalPaise)}</span>
        </div>

        {order.splitBill && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                {t.split.title} (
                {order.splitBill.mode === "equal"
                  ? t.split.equalShort
                  : t.split.byItemShort}
                )
              </span>
              <span className="text-xs font-bold text-slate-600">
                {t.split.groupMembers(
                  order.splitBill.shares.length,
                  order.splitBill.shares.filter((s) => s.paid).length
                )}
              </span>
            </div>
            <div className="space-y-1.5">
              {order.splitBill.shares.map((share) => (
                <div
                  key={share.id}
                  className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs shadow-sm"
                >
                  <div>
                    <span className="font-bold text-slate-900">
                      {share.name}
                    </span>
                    <span className="ml-2 uppercase text-slate-600">
                      •{" "}
                      {share.paymentMethod === "card"
                        ? `Card •••• ${share.cardLast4 ?? "4242"}`
                        : share.paymentMethod.replace("_", " ")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-slate-900">
                      {formatPricePaise(share.amountPaise)}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        share.paid
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {share.paid ? t.split.paidBadge : t.split.dueBadge}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
