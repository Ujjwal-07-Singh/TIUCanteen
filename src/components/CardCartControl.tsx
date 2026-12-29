"use client";

import { useEffect, useRef, useState } from "react";
import { Ban, Check, Minus, Plus, ShoppingCart } from "lucide-react";
import { MAX_ORDER_ITEM_QTY } from "@/components/CartContext";
import { useLanguage } from "@/components/LanguageContext";
import { getItemAvailability } from "@/lib/availability";
import type { MenuItem } from "@/types/canteen";

interface CardCartControlProps {
  item: MenuItem;
  quantity: number;
  onAdd: () => void;
  onDecrement: () => void;
  compact?: boolean;
}

/**
 * Shared Add-to-Cart button, live +/- quantity selector, stock guard,
 * and transient visual feedback used on both menu and featured food cards.
 */
export function CardCartControl({
  item,
  quantity,
  onAdd,
  onDecrement,
  compact = false,
}: CardCartControlProps) {
  const { t } = useLanguage();
  const availability = getItemAvailability(item);
  const soldOut = !availability.canOrder;
  const maxAllowed = Math.min(availability.remainingStock, MAX_ORDER_ITEM_QTY);
  const atMaxStock = quantity >= maxAllowed;

  const [feedback, setFeedback] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function triggerFeedback(message: string) {
    setFeedback(message);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setFeedback(null);
    }, 1500);
  }

  function handleAddClick() {
    if (soldOut || atMaxStock) return;
    const wasEmpty = quantity === 0;
    onAdd();
    triggerFeedback(wasEmpty ? t.card.addedToCart : t.card.addedOne);
  }

  const buttonHeight = compact ? "min-h-[40px]" : "min-h-[44px]";
  const stepperBtnSize = compact ? "h-[40px] w-[36px]" : "h-[44px] w-[42px]";

  if (soldOut) {
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        aria-label={`${item.name} — ${t.card.soldOut}`}
        className={`inline-flex ${buttonHeight} shrink-0 cursor-not-allowed items-center justify-center gap-1.5 rounded-xl bg-slate-200 px-3.5 text-xs font-bold text-slate-600`}
      >
        <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t.card.soldOut}</span>
      </button>
    );
  }

  return (
    <div className="relative flex flex-col items-end gap-1">
      {feedback && (
        <span
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm animate-pulse"
        >
          <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
          {feedback}
        </span>
      )}

      {quantity > 0 ? (
        <div
          className={`inline-flex ${buttonHeight} items-center rounded-xl border-2 border-tiu-navy bg-tiu-navy/5 shadow-sm transition ${
            feedback ? "ring-2 ring-emerald-500/40" : ""
          }`}
        >
          <button
            type="button"
            aria-label={`Decrease quantity of ${item.name}`}
            onClick={onDecrement}
            className={`flex ${stepperBtnSize} items-center justify-center rounded-l-[10px] text-tiu-navy transition hover:bg-tiu-navy hover:text-white active:scale-95`}
          >
            <Minus className="h-4 w-4" />
          </button>
          <span
            aria-label={`${quantity} ${item.name} in cart`}
            className="min-w-[32px] px-1 text-center text-sm font-extrabold text-tiu-navy tabular-nums"
          >
            {quantity}
          </span>
          <button
            type="button"
            aria-label={`Increase quantity of ${item.name}`}
            disabled={atMaxStock}
            onClick={handleAddClick}
            className={`flex ${stepperBtnSize} items-center justify-center rounded-r-[10px] text-tiu-navy transition hover:bg-tiu-navy hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-tiu-navy`}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleAddClick}
          className={`inline-flex ${buttonHeight} shrink-0 items-center justify-center gap-1.5 rounded-xl bg-tiu-saffron px-4 text-xs font-extrabold text-tiu-navy shadow-sm transition hover:bg-amber-400 active:scale-[0.97]`}
        >
          <ShoppingCart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t.card.addToCart}</span>
        </button>
      )}
    </div>
  );
}
