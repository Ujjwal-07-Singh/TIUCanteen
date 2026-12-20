"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { AvailabilityBadge } from "@/components/AvailabilityBadge";
import { useCart } from "@/components/CartContext";
import { SplitBillPanel } from "@/components/SplitBillPanel";
import {
  findCartAvailabilityIssues,
  getItemAvailability,
} from "@/lib/availability";
import { formatPricePaise } from "@/lib/pricing";
import { validateCheckoutSubmission } from "@/lib/validation";
import { useCanteenStream } from "@/lib/useCanteenStream";
import type { Order, PaymentMethod, PickupSlot } from "@/types/canteen";

export function CartDrawer() {
  const router = useRouter();
  const {
    cart,
    totalItems,
    totalPaise,
    isAllQuickGrab,
    selectedSlotId,
    studentName,
    studentId,
    isDrawerOpen,
    splitEnabled,
    splitMode,
    splitMembers,
    splitAssignments,
    closeDrawer,
    addItem,
    decrementItem,
    setQuantity,
    clearCart,
    setSelectedSlotId,
    setStudentProfile,
    savePlacedOrder,
  } = useCart();

  const { data } = useCanteenStream();

  const [nameInput, setNameInput] = useState(studentName);
  const [rollInput, setRollInput] = useState(studentId);
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("card");
  const [cardLast4, setCardLast4] = useState("4242");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [suggestedSlot, setSuggestedSlot] = useState<PickupSlot | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `key-${Date.now()}`
  );

  useEffect(() => {
    if (!nameInput && studentName) setNameInput(studentName);
    if (!rollInput && studentId) setRollInput(studentId);
  }, [studentName, studentId, nameInput, rollInput]);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDrawerOpen, closeDrawer]);

  const menuById = useMemo(
    () => new Map((data?.menu ?? []).map((m) => [m.id, m])),
    [data?.menu]
  );

  const slots = useMemo(() => data?.slots ?? [], [data?.slots]);
  const selectedSlot = useMemo(
    () => slots.find((s) => s.id === selectedSlotId) ?? null,
    [slots, selectedSlotId]
  );

  useEffect(() => {
    if (!slots.length) return;
    const current = slots.find((s) => s.id === selectedSlotId);
    if (!current || !current.isActive || current.reservedCount >= current.maxOrders) {
      const next = slots.find(
        (s) => s.isActive && s.reservedCount < s.maxOrders
      );
      if (next) setSelectedSlotId(next.id);
    }
  }, [slots, selectedSlotId, setSelectedSlotId]);

  const liveDataLoaded = Boolean(data?.menu && data?.slots?.length);
  const hasValidSlot = Boolean(
    selectedSlot &&
      selectedSlot.isActive &&
      selectedSlot.reservedCount < selectedSlot.maxOrders
  );

  const unavailableEntries = useMemo(() => {
    if (!data?.menu) return [];
    return findCartAvailabilityIssues(cart, menuById);
  }, [cart, data?.menu, menuById]);

  const hasUnavailableItem = unavailableEntries.length > 0;

  const liveTotalPaise = useMemo(() => {
    if (!data?.menu) return totalPaise;
    return cart.reduce((sum, entry) => {
      const unit = menuById.get(entry.menuItemId)?.pricePaise ?? entry.pricePaise;
      return sum + unit * entry.quantity;
    }, 0);
  }, [cart, data?.menu, menuById, totalPaise]);

  const cartSignature = useMemo(
    () =>
      `${selectedSlotId}|${cart.map((c) => `${c.menuItemId}:${c.quantity}`).join(",")}`,
    [cart, selectedSlotId]
  );

  useEffect(() => {
    setIdempotencyKey(
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `key-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    );
  }, [cartSignature]);

  if (!isDrawerOpen) return null;

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0 || submitting) return;

    setErrorMessage(null);
    setSuggestedSlot(null);

    const validationError = validateCheckoutSubmission({
      studentName: nameInput,
      studentId: rollInput,
      splitEnabled,
      splitMembers,
    });
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSubmitting(true);
    setStudentProfile(nameInput.trim(), rollInput.trim().toUpperCase());

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: nameInput.trim(),
          studentId: rollInput.trim().toUpperCase(),
          slotId: selectedSlotId,
          paymentMethod,
          items: cart.map((c) => ({
            menuItemId: c.menuItemId,
            quantity: c.quantity,
          })),
          ...(splitEnabled
            ? {
                splitBill: {
                  mode: splitMode,
                  members: splitMembers.map((m) => ({
                    id: m.id,
                    name: m.name.trim() || "Student",
                    studentId: m.studentId?.trim() || undefined,
                    paymentMethod: m.paymentMethod,
                    cardLast4:
                      m.paymentMethod === "card"
                        ? m.cardLast4?.trim() || "4242"
                        : undefined,
                    paid: m.paid,
                  })),
                  assignments: splitAssignments,
                },
              }
            : {}),
          idempotencyKey,
        }),
      });

      const payload = (await res.json()) as {
        order?: Order;
        error?: string;
        code?: string;
        nextSlot?: PickupSlot | null;
      };

      if (!res.ok || !payload.order) {
        setErrorMessage(payload.error ?? "Unable to place pre-order.");
        if (payload.code === "SLOT_FULL" && payload.nextSlot) {
          setSuggestedSlot(payload.nextSlot);
        }
        setIdempotencyKey(
          `key-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
        );
        return;
      }

      savePlacedOrder(payload.order);
      clearCart();
      closeDrawer();
      router.push(`/orders/${payload.order.id}`);
    } catch {
      setErrorMessage(
        "Network hiccup on campus Wi-Fi. Tap Confirm again — your order won't duplicate."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[2px]"
      onClick={closeDrawer}
    >
      <aside
        aria-label="Quick Pre-Order Drawer"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-tiu-navy px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-tiu-saffron" />
            <div>
              <h2 className="text-base font-extrabold leading-tight">
                Quick Pre-Order Tray ({totalItems})
              </h2>
              <p className="text-[11px] text-slate-300">
                Reserve a break slot &amp; get your token instantly
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close pre-order tray"
            onClick={closeDrawer}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <ShoppingBag className="h-12 w-12 text-slate-300" />
            <h3 className="mt-3 text-base font-bold text-slate-900">
              Your tray is empty
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Tap <strong>+ Add</strong> on any menu item to reserve a break
              pickup slot.
            </p>
            <button
              type="button"
              onClick={closeDrawer}
              className="mt-4 min-h-[44px] rounded-xl bg-tiu-navy px-5 text-xs font-bold text-white"
            >
              Browse Menu
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleCheckout}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
              {hasUnavailableItem && (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-950"
                >
                  <div className="flex items-start gap-2 font-bold text-rose-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>
                      Availability changed while items were in your tray
                    </span>
                  </div>
                  <ul className="mt-2 space-y-2">
                    {unavailableEntries.map(
                      ({ entry, reason, availableStock }) => (
                        <li
                          key={entry.menuItemId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-white px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-bold text-slate-900">
                              {entry.name}
                            </div>
                            <div className="text-[11px] font-semibold text-rose-700">
                              {reason === "sold_out"
                                ? "Marked Sold Out by canteen staff"
                                : `Only ${availableStock} left (you have ${entry.quantity})`}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {reason === "over_stock" && (
                              <button
                                type="button"
                                onClick={() =>
                                  setQuantity(entry.menuItemId, availableStock)
                                }
                                className="rounded-lg bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-200"
                              >
                                Set to {availableStock}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setQuantity(entry.menuItemId, 0)}
                              className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                            >
                              Remove
                            </button>
                          </div>
                        </li>
                      )
                    )}
                  </ul>
                </div>
              )}

              {/* Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Items
                  </span>
                  <div className="flex items-center gap-2">
                    {isAllQuickGrab && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        <Zap className="h-3 w-3" />
                        Express Lane
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={clearCart}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-3">
                  {cart.map((entry) => {
                    const liveItem = menuById.get(entry.menuItemId);
                    const unitPrice = liveItem?.pricePaise ?? entry.pricePaise;
                    const availability = liveItem
                      ? getItemAvailability(liveItem)
                      : null;
                    const atMax =
                      !liveItem ||
                      !liveItem.isAvailable ||
                      entry.quantity >= liveItem.dailyStock;
                    return (
                      <div
                        key={entry.menuItemId}
                        className="flex items-center justify-between gap-2 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-bold text-slate-900">
                              {entry.name}
                            </span>
                            {liveItem && (
                              <AvailabilityBadge
                                item={liveItem}
                                showStockCount
                                compact
                              />
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            {formatPricePaise(unitPrice)} each
                            {availability?.isLimited &&
                              ` • Only ${availability.remainingStock} left`}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-50">
                            <button
                              type="button"
                              aria-label={`Decrease ${entry.name}`}
                              onClick={() => decrementItem(entry.menuItemId)}
                              className="flex h-8 w-8 items-center justify-center text-slate-700 hover:bg-slate-200/70"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[22px] text-center text-xs font-bold">
                              {entry.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase ${entry.name}`}
                              disabled={atMax}
                              onClick={() => {
                                if (liveItem) addItem(liveItem);
                              }}
                              className="flex h-8 w-8 items-center justify-center text-slate-700 hover:bg-slate-200/70 disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="min-w-[52px] text-right text-xs font-extrabold text-slate-900">
                            {formatPricePaise(unitPrice * entry.quantity)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Compact Slot Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <Clock className="h-3.5 w-3.5 text-tiu-blue" />
                    Break Pickup Window
                  </span>
                  <Link
                    href="/cart"
                    onClick={closeDrawer}
                    className="text-[11px] font-bold text-tiu-blue hover:underline"
                  >
                    Full View →
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {slots.map((slot) => {
                    const left = Math.max(0, slot.maxOrders - slot.reservedCount);
                    const full = !slot.isActive || left === 0;
                    const active = slot.id === selectedSlotId && !full;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={full}
                        onClick={() => setSelectedSlotId(slot.id)}
                        className={`rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                          full
                            ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                            : active
                              ? "border-tiu-navy bg-tiu-navy/5 ring-2 ring-tiu-navy"
                              : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="font-bold text-slate-900">
                          {slot.label}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold">
                          {full
                            ? slot.isActive
                              ? "FULL"
                              : "Paused"
                            : `${left} open`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Student Details */}
              <div className="space-y-2.5">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">
                  Student Pass Info
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Your Name (e.g. Ananya Roy)"
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-tiu-navy"
                />
                <input
                  type="text"
                  required
                  minLength={3}
                  value={rollInput}
                  onChange={(e) => setRollInput(e.target.value)}
                  placeholder="TIU Roll / ID (e.g. TIU24CSE108)"
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm uppercase outline-none focus:border-tiu-navy"
                />

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {(
                    [
                      { id: "card", label: "💳 Card" },
                      { id: "campus_wallet", label: "Wallet" },
                      { id: "upi", label: "UPI" },
                      { id: "counter_pay", label: "Counter" },
                    ] as const
                  ).map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`flex min-h-[38px] items-center justify-center gap-1 rounded-xl border text-xs font-bold ${
                        paymentMethod === pm.id
                          ? "border-tiu-navy bg-tiu-navy text-white"
                          : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      {paymentMethod === pm.id ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <CreditCard className="h-3.5 w-3.5" />
                      )}
                      {pm.label}
                    </button>
                  ))}
                </div>

                {paymentMethod === "card" && !splitEnabled && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                    <span className="font-bold text-slate-700">
                      Card Ending In
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={cardLast4}
                      onChange={(e) =>
                        setCardLast4(
                          e.target.value.replace(/\D/g, "").slice(0, 4)
                        )
                      }
                      className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-bold text-slate-900"
                    />
                  </div>
                )}
              </div>

              <SplitBillPanel
                cart={cart}
                menuById={menuById}
                liveTotalPaise={liveTotalPaise}
                compact
              />

              {(!liveDataLoaded || !hasValidSlot || hasUnavailableItem) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs font-semibold text-amber-950">
                  {!liveDataLoaded
                    ? "Syncing live break slots and stock..."
                    : !hasValidSlot
                      ? "All break slots are currently full or paused."
                      : "Some items in your tray are sold out or exceed stock."}
                </div>
              )}

              {errorMessage && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  <div className="flex items-start gap-2 font-bold">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                  {suggestedSlot && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSlotId(suggestedSlot.id);
                        setErrorMessage(null);
                        setSuggestedSlot(null);
                      }}
                      className="mt-2 rounded-lg bg-rose-900 px-3 py-1 text-xs font-bold text-white"
                    >
                      Switch to {suggestedSlot.label}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Footer CTA */}
            <div className="border-t border-slate-200 bg-slate-50 p-4">
              <button
                type="submit"
                disabled={
                  submitting || !liveDataLoaded || !hasValidSlot || hasUnavailableItem
                }
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-tiu-saffron px-4 text-sm font-extrabold text-tiu-navy shadow-sm transition hover:bg-amber-400 disabled:opacity-60"
              >
                {submitting
                  ? "Reserving Slot & Token..."
                  : `Confirm Pre-Order • ${formatPricePaise(liveTotalPaise)}`}
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
