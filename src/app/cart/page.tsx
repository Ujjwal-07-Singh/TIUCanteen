"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Zap,
} from "lucide-react";
import { AvailabilityBadge } from "@/components/AvailabilityBadge";
import { useCart } from "@/components/CartContext";
import { CrowdMeter } from "@/components/CrowdMeter";
import { SlotPicker } from "@/components/SlotPicker";
import { SplitBillPanel } from "@/components/SplitBillPanel";
import {
  findCartAvailabilityIssues,
  getItemAvailability,
} from "@/lib/availability";
import { validateCheckoutSubmission } from "@/lib/validation";
import { formatPricePaise } from "@/lib/pricing";
import { useCanteenStream } from "@/lib/useCanteenStream";
import type { Order, PaymentMethod, PickupSlot } from "@/types/canteen";

export default function CartPage() {
  const router = useRouter();
  const { data, loading } = useCanteenStream();
  const {
    cart,
    totalItems,
    totalPaise,
    isAllQuickGrab,
    selectedSlotId,
    studentName,
    studentId,
    splitEnabled,
    splitMode,
    splitMembers,
    splitAssignments,
    addItem,
    decrementItem,
    setQuantity,
    clearCart,
    setSelectedSlotId,
    setStudentProfile,
    savePlacedOrder,
  } = useCart();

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

  const menuById = useMemo(
    () => new Map((data?.menu ?? []).map((m) => [m.id, m])),
    [data?.menu]
  );

  const selectedSlot = useMemo(
    () => (data?.slots ?? []).find((s) => s.id === selectedSlotId) ?? null,
    [data?.slots, selectedSlotId]
  );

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

  // Generate a fresh idempotency key whenever the cart contents or slot change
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

  // Auto-select first open slot if selected slot becomes full
  useEffect(() => {
    if (!data?.slots) return;
    const current = data.slots.find((s) => s.id === selectedSlotId);
    if (!current || !current.isActive || current.reservedCount >= current.maxOrders) {
      const next = data.slots.find(
        (s) => s.isActive && s.reservedCount < s.maxOrders
      );
      if (next) {
        setSelectedSlotId(next.id);
      }
    }
  }, [data?.slots, selectedSlotId, setSelectedSlotId]);

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0 || submitting) return;

    setErrorMessage(null);
    setSuggestedSlot(null);

    const validationError = validateCheckoutSubmission({
      studentName: nameInput,
      studentId: rollInput,
      paymentMethod,
      cardLast4,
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
        // Generate a fresh key if validation rejected the submission
        setIdempotencyKey(`key-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
        return;
      }

      savePlacedOrder(payload.order);
      clearCart();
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-tiu-blue hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Menu
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            Pre-Order &amp; Break Slot Reservation
          </h1>
        </div>

        {data?.crowd && <CrowdMeter crowd={data.crowd} compact />}
      </div>

      {cart.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
          <ShoppingBag className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            Your pre-order tray is empty
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Add items from the menu to reserve a break-time pickup slot and skip
            the counter line.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-tiu-navy px-5 text-sm font-bold text-white hover:bg-tiu-blue"
          >
            Browse Menu &amp; Prices
          </Link>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={handleCheckout}
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          {/* Left column: Items & Slot Picker */}
          <div className="space-y-6 lg:col-span-8">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Selected Items ({totalItems})
                </h2>
                <div className="flex items-center gap-2">
                  {isAllQuickGrab && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                      <Zap className="h-3.5 w-3.5" />
                      Express Quick-Grab Lane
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

              {hasUnavailableItem && (
                <div
                  role="alert"
                  className="mb-4 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-950"
                >
                  <div className="flex items-start gap-2 font-bold text-rose-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>
                      Some items became unavailable while in your tray. Remove or
                      adjust quantities before placing your order.
                    </span>
                  </div>
                  <ul className="mt-3 space-y-2">
                    {unavailableEntries.map(
                      ({ entry, reason, availableStock }) => (
                        <li
                          key={entry.menuItemId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-white px-3 py-2"
                        >
                          <div>
                            <div className="font-bold text-slate-900">
                              {entry.name}
                            </div>
                            <div className="text-[11px] font-semibold text-rose-700">
                              {reason === "sold_out"
                                ? "Currently Sold Out — unavailable for checkout"
                                : `Only ${availableStock} left in stock (tray has ${entry.quantity})`}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {reason === "over_stock" && (
                              <button
                                type="button"
                                onClick={() =>
                                  setQuantity(entry.menuItemId, availableStock)
                                }
                                className="min-h-[44px] rounded-lg bg-amber-100 px-3 text-xs font-bold text-amber-950 hover:bg-amber-200"
                              >
                                Set to {availableStock}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setQuantity(entry.menuItemId, 0)}
                              className="min-h-[44px] rounded-lg bg-rose-700 px-3 text-xs font-bold text-white hover:bg-rose-800"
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

              <div className="divide-y divide-slate-100">
                {cart.map((entry) => {
                  const liveItem = menuById.get(entry.menuItemId);
                  const unitPrice = liveItem?.pricePaise ?? entry.pricePaise;
                  const lineTotal = unitPrice * entry.quantity;
                  const availability = liveItem
                    ? getItemAvailability(liveItem)
                    : null;
                  const overStock =
                    Boolean(liveItem) &&
                    liveItem!.isAvailable &&
                    entry.quantity > liveItem!.dailyStock;
                  const atMaxStock =
                    !liveItem ||
                    !liveItem.isAvailable ||
                    entry.quantity >= liveItem.dailyStock;
                  return (
                    <div
                      key={entry.menuItemId}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">
                            {entry.name}
                          </span>
                          {entry.isQuickGrab && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                              Quick-Grab
                            </span>
                          )}
                          {liveItem && (
                            <AvailabilityBadge
                              item={liveItem}
                              showStockCount
                              compact
                            />
                          )}
                          {overStock && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                              Exceeds stock ({liveItem?.dailyStock} left)
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {formatPricePaise(unitPrice)} each
                          {availability?.isLimited &&
                            ` • Hurry, only ${availability.remainingStock} left`}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-300 bg-slate-50">
                          <button
                            type="button"
                            aria-label={`Decrease ${entry.name}`}
                            onClick={() => decrementItem(entry.menuItemId)}
                            className="flex h-[44px] w-[44px] items-center justify-center text-slate-800 hover:bg-slate-200/70"
                          >
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <span
                            aria-label={`${entry.quantity} ${entry.name} in tray`}
                            className="min-w-[28px] text-center text-sm font-bold text-slate-900"
                          >
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${entry.name}`}
                            disabled={atMaxStock}
                            onClick={() => {
                              if (liveItem) addItem(liveItem);
                            }}
                            className="flex h-[44px] w-[44px] items-center justify-center text-slate-800 hover:bg-slate-200/70 disabled:opacity-40"
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="min-w-[64px] text-right text-sm font-extrabold text-slate-900">
                          {formatPricePaise(lineTotal)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Group Split Bill & Self-Pay */}
            <SplitBillPanel
              cart={cart}
              menuById={menuById}
              liveTotalPaise={liveTotalPaise}
            />

            {/* Break Slot Picker */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              {loading && !data ? (
                <div className="py-6 text-center text-sm text-slate-500">
                  Loading live break slots...
                </div>
              ) : (
                <SlotPicker
                  slots={data?.slots ?? []}
                  selectedSlotId={selectedSlotId}
                  onSelect={setSelectedSlotId}
                />
              )}
            </section>
          </div>

          {/* Right column: Student details, Payment & Confirm */}
          <div className="space-y-4 lg:col-span-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">
                Student Pickup Pass Details
              </h2>

              <div className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="studentName"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    Student Name
                  </label>
                  <input
                    id="studentName"
                    type="text"
                    required
                    minLength={2}
                    aria-invalid={
                      Boolean(errorMessage?.toLowerCase().includes("name"))
                    }
                    aria-describedby={
                      errorMessage ? "cart-checkout-error" : undefined
                    }
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="e.g. Ananya Mukherjee"
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-tiu-navy"
                  />
                </div>

                <div>
                  <label
                    htmlFor="studentId"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    TIU Student ID / Roll No.
                  </label>
                  <input
                    id="studentId"
                    type="text"
                    required
                    minLength={3}
                    aria-invalid={
                      Boolean(errorMessage?.toLowerCase().includes("student id"))
                    }
                    aria-describedby={
                      errorMessage ? "cart-checkout-error" : undefined
                    }
                    value={rollInput}
                    onChange={(e) => setRollInput(e.target.value)}
                    placeholder="e.g. TIU24CSE108"
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm uppercase text-slate-900 placeholder:text-slate-500 focus:border-tiu-navy"
                  />
                </div>

                <div>
                  <span
                    id="cart-payment-mode-label"
                    className="mb-1.5 block text-xs font-bold text-slate-700"
                  >
                    Payment Mode
                  </span>
                  <div
                    role="group"
                    aria-labelledby="cart-payment-mode-label"
                    className="grid grid-cols-1 gap-2"
                  >
                    {(
                      [
                        {
                          id: "card",
                          label: "💳 Debit / Credit Card (Self-Pay)",
                        },
                        {
                          id: "campus_wallet",
                          label: "TIU Campus Wallet (Instant)",
                        },
                        { id: "upi", label: "UPI / GPay / PhonePe" },
                        {
                          id: "counter_pay",
                          label: "Pay at Express Counter",
                        },
                      ] as const
                    ).map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        aria-pressed={paymentMethod === pm.id}
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3 text-xs font-bold transition ${
                          paymentMethod === pm.id
                            ? "border-tiu-navy bg-tiu-navy/5 text-tiu-navy"
                            : "border-slate-300 text-slate-800 hover:border-slate-400"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <CreditCard className="h-4 w-4" aria-hidden="true" />
                          {pm.label}
                        </span>
                        {paymentMethod === pm.id && (
                          <CheckCircle2 className="h-4 w-4 text-tiu-navy" aria-hidden="true" />
                        )}
                      </button>
                    ))}
                  </div>

                  {paymentMethod === "card" && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                      <label
                        htmlFor="cart-card-last4"
                        className="font-bold text-slate-700"
                      >
                        Card Ending In
                      </label>
                      <input
                        id="cart-card-last4"
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        aria-invalid={
                          Boolean(errorMessage?.toLowerCase().includes("digits"))
                        }
                        value={cardLast4}
                        onChange={(e) =>
                          setCardLast4(
                            e.target.value.replace(/\D/g, "").slice(0, 4)
                          )
                        }
                        className="min-h-[40px] w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-bold text-slate-900"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Items Total</span>
                  <span>{formatPricePaise(liveTotalPaise)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Queue Handling Fee</span>
                  <span className="font-semibold text-emerald-800">FREE</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-extrabold text-slate-900">
                  <span>Total Payable</span>
                  <span>{formatPricePaise(liveTotalPaise)}</span>
                </div>
              </div>

              {(!liveDataLoaded || !hasValidSlot || hasUnavailableItem) && (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-950"
                >
                  {!liveDataLoaded
                    ? "Syncing live break slots and item stock..."
                    : !hasValidSlot
                      ? "All break slots are currently full or paused. Please wait for the next slot to open."
                      : "One or more items in your tray are sold out or exceed remaining stock. Adjust quantities to continue."}
                </div>
              )}

              {errorMessage && (
                <div
                  id="cart-checkout-error"
                  role="alert"
                  className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
                >
                  <div className="flex items-start gap-2 font-bold">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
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
                      className="mt-2 min-h-[40px] rounded-lg bg-rose-900 px-3 py-1.5 font-bold text-white"
                    >
                      Switch to {suggestedSlot.label}
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={
                  submitting || !liveDataLoaded || !hasValidSlot || hasUnavailableItem
                }
                className="mt-5 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-tiu-saffron px-4 text-sm font-extrabold text-tiu-navy shadow-sm transition hover:bg-amber-400 disabled:opacity-60"
              >
                {submitting
                  ? "Reserving Slot & Token..."
                  : `Confirm Pre-Order • ${formatPricePaise(liveTotalPaise)}`}
              </button>
            </section>
          </div>
        </form>
      )}
    </div>
  );
}
