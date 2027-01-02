"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { MAX_ORDER_ITEM_QTY, useCart } from "@/components/CartContext";
import { useLanguage } from "@/components/LanguageContext";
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
  const { locale, t } = useLanguage();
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
    savePlacedOrder,
  } = useCart();

  const { data, refresh } = useCanteenStream();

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
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const triggerElementRef = useRef<HTMLElement | null>(null);
  const syncedProfileRef = useRef(false);

  useEffect(() => {
    if (syncedProfileRef.current) return;
    if (studentName || studentId) {
      syncedProfileRef.current = true;
      setNameInput((prev) => prev || studentName);
      setRollInput((prev) => prev || studentId);
    }
  }, [studentName, studentId]);

  useEffect(() => {
    if (!isDrawerOpen) {
      setErrorMessage(null);
      setSuggestedSlot(null);
      return;
    }
    triggerElementRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => closeButtonRef.current?.focus());

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      if (triggerElementRef.current?.isConnected) {
        triggerElementRef.current.focus();
      }
    };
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
    if (!slots.length || suggestedSlot) return;
    const current = slots.find((s) => s.id === selectedSlotId);
    if (!current || !current.isActive || current.reservedCount >= current.maxOrders) {
      const next = slots.find(
        (s) => s.isActive && s.reservedCount < s.maxOrders
      );
      if (next) setSelectedSlotId(next.id);
    }
  }, [slots, selectedSlotId, suggestedSlot, setSelectedSlotId]);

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

  const itemsSignature = useMemo(
    () => cart.map((c) => `${c.menuItemId}:${c.quantity}`).join(","),
    [cart]
  );

  useEffect(() => {
    setErrorMessage(null);
    setSuggestedSlot(null);
  }, [itemsSignature]);

  const cartSignature = useMemo(
    () => `${selectedSlotId}|${itemsSignature}`,
    [itemsSignature, selectedSlotId]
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
    if (
      cart.length === 0 ||
      submitting ||
      !liveDataLoaded ||
      !hasValidSlot ||
      hasUnavailableItem
    ) {
      return;
    }

    setErrorMessage(null);
    setSuggestedSlot(null);

    const validationError = validateCheckoutSubmission({
      studentName: nameInput,
      studentId: rollInput,
      paymentMethod,
      cardLast4,
      splitEnabled,
      splitMembers,
      locale,
    });
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSubmitting(true);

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
        void refresh();
        return;
      }

      savePlacedOrder(payload.order);
      clearCart();
      closeDrawer();
      router.push(`/orders/${payload.order.id}`);
    } catch {
      setErrorMessage(t.cart.networkHiccup);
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
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-tiu-navy px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-tiu-saffron shrink-0" aria-hidden="true" />
            <div>
              <h2
                id="cart-drawer-title"
                className="text-base font-extrabold leading-tight"
              >
                {t.cart.drawerTitle(totalItems)}
              </h2>
              <p className="text-xs text-slate-200">
                {t.cart.drawerSubtitle}
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label={t.cart.closeDrawerAria}
            onClick={closeDrawer}
            className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <ShoppingBag className="h-12 w-12 text-slate-400" aria-hidden="true" />
            <h3 className="mt-3 text-base font-bold text-slate-900">
              {t.cart.emptyTitle}
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {t.cart.drawerEmptyHint}
            </p>
            <button
              type="button"
              onClick={closeDrawer}
              className="mt-4 min-h-[44px] rounded-xl bg-tiu-navy px-5 text-xs font-bold text-white"
            >
              {t.cart.browseMenu}
            </button>
          </div>
        ) : (
          <form
            noValidate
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
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                    <span>{t.cart.availabilityChanged}</span>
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
                            <div className="text-xs font-semibold text-rose-700">
                              {reason === "sold_out"
                                ? t.cart.markedSoldOut
                                : t.cart.onlyLeft(availableStock, entry.quantity)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {reason === "over_stock" && (
                              <button
                                type="button"
                                onClick={() =>
                                  setQuantity(entry.menuItemId, availableStock)
                                }
                                className="min-h-[40px] rounded-lg bg-amber-100 px-3 py-1 text-xs font-bold text-amber-950 hover:bg-amber-200"
                              >
                                {t.cart.setTo(availableStock)}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setQuantity(entry.menuItemId, 0)}
                              className="min-h-[40px] rounded-lg bg-rose-700 px-3 py-1 text-xs font-bold text-white hover:bg-rose-800"
                            >
                              {t.cart.remove}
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
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    {t.cart.selectedItems(totalItems)}
                  </span>
                  <div className="flex items-center gap-2">
                    {isAllQuickGrab && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                        <Zap className="h-3 w-3" aria-hidden="true" />
                        {t.cart.expressLane}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={clearCart}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.cart.clear}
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
                      entry.quantity >=
                        Math.min(liveItem.dailyStock, MAX_ORDER_ITEM_QTY);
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
                          <div className="text-xs text-slate-600">
                            {formatPricePaise(unitPrice)} {t.cart.each}
                            {availability?.isLimited &&
                              ` • ${t.card.hurryLeft(availability.remainingStock)}`}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-50">
                            <button
                              type="button"
                              aria-label={`Decrease ${entry.name}`}
                              onClick={() => decrementItem(entry.menuItemId)}
                              className="flex h-10 w-10 items-center justify-center text-slate-800 hover:bg-slate-200/70"
                            >
                              <Minus className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <span
                              aria-label={`${entry.quantity} in tray`}
                              className="min-w-[24px] text-center text-xs font-bold text-slate-900"
                            >
                              {entry.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase ${entry.name}`}
                              disabled={atMax}
                              onClick={() => {
                                if (liveItem) addItem(liveItem);
                              }}
                              className="flex h-10 w-10 items-center justify-center text-slate-800 hover:bg-slate-200/70 disabled:opacity-40"
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" />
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
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                    <Clock className="h-3.5 w-3.5 text-tiu-blue" aria-hidden="true" />
                    {t.cart.breakPickupWindow}
                  </span>
                  <Link
                    href="/cart"
                    onClick={closeDrawer}
                    className="text-xs font-bold text-tiu-blue hover:underline"
                  >
                    {t.cart.fullView}
                  </Link>
                </div>

                <div
                  role="group"
                  aria-label={t.cart.breakPickupWindow}
                  className="grid grid-cols-2 gap-2"
                >
                  {slots.map((slot) => {
                    const left = Math.max(0, slot.maxOrders - slot.reservedCount);
                    const full = !slot.isActive || left === 0;
                    const active = slot.id === selectedSlotId && !full;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={full}
                        aria-pressed={active}
                        onClick={() => {
                          setSelectedSlotId(slot.id);
                          setErrorMessage(null);
                          setSuggestedSlot(null);
                        }}
                        className={`min-h-[52px] rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                          full
                            ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-600"
                            : active
                              ? "border-tiu-navy bg-tiu-navy/5 ring-2 ring-tiu-navy"
                              : "border-slate-300 bg-white hover:border-slate-400"
                        }`}
                      >
                        <div className="font-bold text-slate-900">
                          {slot.label}
                        </div>
                        <div className="mt-0.5 text-xs font-semibold">
                          {full
                            ? slot.isActive
                              ? t.cart.fullLabel
                              : t.cart.pausedLabel
                            : `${left} ${t.cart.openSuffix}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Student Details */}
              <div className="space-y-2.5">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                  {t.cart.studentPassInfo}
                </span>
                <div>
                  <label
                    htmlFor="drawer-student-name"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    {t.cart.fullNameLabel}
                  </label>
                  <input
                    id="drawer-student-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    aria-invalid={errorMessage === t.validation.nameMin}
                    aria-describedby={
                      errorMessage ? "drawer-checkout-error" : undefined
                    }
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder={t.cart.namePlaceholder}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-tiu-navy"
                  />
                </div>
                <div>
                  <label
                    htmlFor="drawer-student-id"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    {t.cart.studentIdLabel}
                  </label>
                  <input
                    id="drawer-student-id"
                    type="text"
                    required
                    minLength={3}
                    maxLength={30}
                    aria-invalid={errorMessage === t.validation.idMin}
                    aria-describedby={
                      errorMessage ? "drawer-checkout-error" : undefined
                    }
                    value={rollInput}
                    onChange={(e) => setRollInput(e.target.value)}
                    placeholder={t.cart.idPlaceholder}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm uppercase text-slate-900 placeholder:text-slate-500 focus:border-tiu-navy"
                  />
                </div>

                <div
                  role="group"
                  aria-label={t.cart.paymentMode}
                  className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
                >
                  {(
                    [
                      { id: "card", label: t.cart.cardShort },
                      { id: "campus_wallet", label: t.cart.walletShort },
                      { id: "upi", label: t.cart.upiShort },
                      { id: "counter_pay", label: t.cart.counterShort },
                    ] as const
                  ).map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      aria-pressed={paymentMethod === pm.id}
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-2 text-xs font-bold ${
                        paymentMethod === pm.id
                          ? "border-tiu-navy bg-tiu-navy text-white"
                          : "border-slate-300 bg-white text-slate-800"
                      }`}
                    >
                      {paymentMethod === pm.id ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <CreditCard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      {pm.label}
                    </button>
                  ))}
                </div>

                {paymentMethod === "card" && !splitEnabled && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                    <label
                      htmlFor="drawer-card-last4"
                      className="font-bold text-slate-700"
                    >
                      {t.cart.cardEndingIn}
                    </label>
                    <input
                      id="drawer-card-last4"
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      aria-invalid={errorMessage === t.validation.cardDigits}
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

              <SplitBillPanel
                cart={cart}
                menuById={menuById}
                liveTotalPaise={liveTotalPaise}
                compact
              />

              {(!liveDataLoaded || !hasValidSlot || hasUnavailableItem) && (
                <div
                  role="status"
                  className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs font-semibold text-amber-950"
                >
                  {!liveDataLoaded
                    ? t.cart.syncingSlots
                    : !hasValidSlot
                      ? t.cart.allSlotsFull
                      : t.cart.unavailableInTray}
                </div>
              )}

              {errorMessage && (
                <div
                  id="drawer-checkout-error"
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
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
                      className="mt-2 min-h-[40px] rounded-lg bg-rose-900 px-3 py-1 text-xs font-bold text-white"
                    >
                      {t.cart.switchToSlot(suggestedSlot.label)}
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
                  ? t.cart.reserving
                  : `${t.cart.confirmPreOrder} • ${formatPricePaise(liveTotalPaise)}`}
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
