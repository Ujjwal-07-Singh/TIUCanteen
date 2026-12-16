"use client";

import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { getItemAvailability } from "@/lib/availability";
import type { MenuItem } from "@/types/canteen";

interface AvailabilityBadgeProps {
  item: Pick<MenuItem, "isAvailable" | "dailyStock">;
  showStockCount?: boolean;
  compact?: boolean;
}

export function AvailabilityBadge({
  item,
  showStockCount = false,
  compact = false,
}: AvailabilityBadgeProps) {
  const availability = getItemAvailability(item);
  const sizeClass = compact
    ? "px-2 py-0.5 text-[11px]"
    : "px-2.5 py-0.5 text-xs";

  if (availability.status === "sold_out") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full bg-rose-100 font-semibold text-rose-800 ${sizeClass}`}
      >
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Sold Out</span>
      </span>
    );
  }

  if (availability.status === "limited_stock") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full bg-amber-100 font-semibold text-amber-900 ring-1 ring-amber-300 ${sizeClass}`}
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Limited Stock
          {showStockCount ? ` · ${availability.remainingStock} left` : ""}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-emerald-100 font-semibold text-emerald-800 ${sizeClass}`}
    >
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        Available
        {showStockCount ? ` · ${availability.remainingStock}` : ""}
      </span>
    </span>
  );
}
