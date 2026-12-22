"use client";

import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import {
  computeSlotCountdown,
  formatCountdownDuration,
} from "@/lib/slots";

interface SlotCountdownProps {
  slotLabel: string;
  startTime?: string;
  endTime?: string;
  compact?: boolean;
}

/**
 * Live 1-second countdown until the selected pickup window opens or closes.
 */
export function SlotCountdown({
  slotLabel,
  startTime,
  endTime,
  compact = false,
}: SlotCountdownProps) {
  const { t } = useLanguage();
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  if (nowMs === null) return null;

  const target =
    startTime && endTime ? { startTime, endTime } : slotLabel;
  const countdown = computeSlotCountdown(target, new Date(nowMs));
  if (!countdown) return null;

  const durationText = formatCountdownDuration(countdown.secondsRemaining);
  const localizedLabel =
    countdown.state === "active"
      ? t.orders.countdownOpenNow(durationText)
      : countdown.state === "upcoming"
        ? t.orders.countdownStartsIn(durationText)
        : t.orders.countdownEnded(durationText);

  const tone =
    countdown.state === "active"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : countdown.state === "upcoming"
        ? "border-sky-200 bg-sky-50 text-sky-900"
        : "border-slate-200 bg-slate-100 text-slate-700";

  return (
    <span
      aria-live="off"
      className={`inline-flex items-center gap-1 rounded-full border font-bold tabular-nums ${tone} ${
        compact ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs"
      }`}
    >
      <Timer
        className={compact ? "h-3 w-3 shrink-0" : "h-3.5 w-3.5 shrink-0"}
        aria-hidden="true"
      />
      <span>{localizedLabel}</span>
    </span>
  );
}
