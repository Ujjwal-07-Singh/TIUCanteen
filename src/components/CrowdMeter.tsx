"use client";

import { Activity, Clock, Flame, Sparkles, Users } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import type { CrowdLevel, CrowdSummary } from "@/types/canteen";

const LEVEL_STYLES: Record<
  CrowdLevel,
  { badge: string; bar: string; border: string; icon: typeof Users }
> = {
  Quiet: {
    badge: "bg-emerald-100 text-emerald-900 border-emerald-300",
    bar: "bg-emerald-500",
    border: "border-emerald-200",
    icon: Sparkles,
  },
  Moderate: {
    badge: "bg-sky-100 text-sky-900 border-sky-300",
    bar: "bg-sky-500",
    border: "border-sky-200",
    icon: Activity,
  },
  Busy: {
    badge: "bg-amber-100 text-amber-900 border-amber-300",
    bar: "bg-amber-500",
    border: "border-amber-200",
    icon: Users,
  },
  "Peak Rush": {
    badge: "bg-rose-100 text-rose-900 border-rose-300",
    bar: "bg-rose-600",
    border: "border-rose-200",
    icon: Flame,
  },
};

export function CrowdMeter({
  crowd,
  compact = false,
}: {
  crowd: CrowdSummary;
  compact?: boolean;
}) {
  const { t } = useLanguage();
  const style = LEVEL_STYLES[crowd.level];
  const Icon = style.icon;
  const levelLabel = t.crowd.levels[crowd.level] ?? crowd.level;

  if (compact) {
    return (
      <div
        className={`inline-flex flex-wrap items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${style.badge}`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {t.crowd.crowdPrefix} {levelLabel}
        </span>
        <span aria-hidden="true" className="opacity-70">•</span>
        <span>
          ~{crowd.estimatedWaitMins} {t.crowd.minWaitSuffix}
        </span>
      </div>
    );
  }

  return (
    <section
      aria-label={t.crowd.ariaLabel}
      className={`rounded-2xl border bg-white p-4 shadow-sm ${style.border}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${style.badge}`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{levelLabel}</span>
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">
              {t.crowd.title}
            </h2>
            <p className="text-xs text-slate-600">
              {crowd.activeQueueCount} {t.crowd.activeOrders} •{" "}
              {crowd.availableSlotsCount} {t.crowd.openBreakSlots}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800">
            <Clock className="h-4 w-4 text-tiu-blue shrink-0" aria-hidden="true" />
            <span>
              {t.crowd.estWait} {crowd.estimatedWaitMins} min
            </span>
          </div>
          {crowd.nextRecommendedSlot && (
            <div className="hidden rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 sm:block">
              {t.crowd.nextOpenSlot}{" "}
              <span className="font-bold">
                {crowd.nextRecommendedSlot.label}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-600">
          <span>{t.crowd.counterLoad}</span>
          <span>
            {crowd.utilizationPercent}
            {t.crowd.capacitySuffix}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={t.crowd.counterLoad}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={crowd.utilizationPercent}
          className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
            style={{ width: `${crowd.utilizationPercent}%` }}
          />
        </div>
      </div>
    </section>
  );
}
