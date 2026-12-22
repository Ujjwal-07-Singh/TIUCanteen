"use client";

import { AlertCircle, CheckCircle2, Clock, Lock } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { SlotCountdown } from "@/components/SlotCountdown";
import type { PickupSlot } from "@/types/canteen";

export function SlotPicker({
  slots,
  selectedSlotId,
  onSelect,
}: {
  slots: PickupSlot[];
  selectedSlotId: string;
  onSelect: (slotId: string) => void;
}) {
  const { t } = useLanguage();
  const recommended =
    slots.find((s) => s.isActive && s.reservedCount < s.maxOrders) ?? null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 sm:text-base">
            {t.cart.chooseSlotTitle}
          </h3>
          <p className="text-xs text-slate-600">
            {t.cart.chooseSlotSubtitle}
          </p>
        </div>
        {recommended && (
          <button
            type="button"
            onClick={() => onSelect(recommended.id)}
            className="min-h-[44px] rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            {t.cart.autoPickSlot(recommended.label)}
          </button>
        )}
      </div>

      <div
        role="group"
        aria-label={t.cart.chooseSlotTitle}
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
      >
        {slots.map((slot) => {
          const remaining = Math.max(0, slot.maxOrders - slot.reservedCount);
          const isFull = !slot.isActive || remaining === 0;
          const isSelected = slot.id === selectedSlotId && !isFull;
          const fillPct = Math.min(
            100,
            Math.round((slot.reservedCount / Math.max(1, slot.maxOrders)) * 100)
          );
          const isAlmostFull = !isFull && remaining <= 3;

          return (
            <button
              key={slot.id}
              type="button"
              disabled={isFull}
              aria-pressed={isSelected}
              aria-label={`${slot.label}, ${slot.breakName}, ${
                isFull
                  ? slot.isActive
                    ? t.cart.fullLabel
                    : t.cart.pausedLabel
                  : `${remaining} ${t.cart.openSuffix}`
              }`}
              onClick={() => onSelect(slot.id)}
              className={`flex min-h-[88px] flex-col justify-between rounded-xl border p-3 text-left transition ${
                isFull
                  ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-600"
                  : isSelected
                    ? "border-tiu-navy bg-tiu-navy/5 ring-2 ring-tiu-navy"
                    : "border-slate-200 bg-white hover:border-tiu-blue"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                    <Clock className="h-3.5 w-3.5 text-tiu-blue shrink-0" aria-hidden="true" />
                    <span>{slot.label}</span>
                  </div>
                  <div className="text-xs font-medium text-slate-600">
                    {slot.breakName}
                  </div>
                </div>

                {isFull ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-900">
                    <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {slot.isActive ? t.cart.fullLabel : t.cart.pausedLabel}
                  </span>
                ) : isSelected ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-tiu-navy" aria-hidden="true" />
                ) : isAlmostFull ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                    <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {remaining} {t.card.leftSuffix}
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-900">
                    {remaining} {t.cart.openSuffix}
                  </span>
                )}
              </div>

              <div className="mt-2.5 space-y-1.5">
                {!isFull && (
                  <div>
                    <SlotCountdown
                      slotLabel={slot.label}
                      startTime={slot.startTime}
                      endTime={slot.endTime}
                      compact
                    />
                  </div>
                )}
                <div className="flex justify-between text-xs text-slate-600">
                  <span>
                    {slot.reservedCount}/{slot.maxOrders} {t.cart.bookedSuffix}
                  </span>
                  <span>{fillPct}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full ${
                      isFull
                        ? "bg-rose-500"
                        : isAlmostFull
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                    }`}
                    style={{ width: `${fillPct}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
