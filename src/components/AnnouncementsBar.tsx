"use client";

import { ArrowRight, Clock, Flame, AlertTriangle, Sparkles } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageContext";

export function AnnouncementsBar() {
  const { t } = useLanguage();

  const hours = [
    { day: t.announcements.monFri, time: "10:30 AM – 3:40 PM", label: t.announcements.breakLunch },
    { day: t.announcements.saturday, time: "11:00 AM – 2:00 PM", label: t.announcements.limitedMenu },
    { day: t.announcements.sunday, time: t.announcements.closed, label: t.announcements.weeklyOff },
  ];

  const announcements = [
    {
      icon: Sparkles,
      color: "text-tiu-saffron",
      title: t.announcements.expressTitle,
      body: t.announcements.expressBody,
    },
    {
      icon: AlertTriangle,
      color: "text-amber-300",
      title: t.announcements.slotCapsTitle,
      body: t.announcements.slotCapsBody,
    },
  ];

  return (
    <section
      aria-label={`${t.announcements.openingHours} & ${t.announcements.announcements}`}
      className="py-16 px-6 sm:px-8 lg:px-12"
    >
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <Clock className="h-6 w-6 text-tiu-navy shrink-0" aria-hidden="true" />
            <h2 className="text-xl font-bold text-slate-900">
              {t.announcements.openingHours}
            </h2>
          </div>
          <div className="space-y-4">
            {hours.map((h) => (
              <div
                key={h.day}
                className="flex flex-wrap items-center justify-between gap-2 py-3 border-b border-slate-100 last:border-none"
              >
                <div>
                  <div className="font-semibold text-slate-900">{h.day}</div>
                  <div className="text-sm text-slate-600">{h.label}</div>
                </div>
                <span className="font-mono text-sm font-bold text-tiu-navy">
                  {h.time}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-tiu-navy p-8 sm:p-10 shadow-sm text-white">
          <div className="flex items-center gap-3 mb-6">
            <Flame className="h-6 w-6 text-tiu-saffron shrink-0" aria-hidden="true" />
            <h2 className="text-xl font-bold">{t.announcements.announcements}</h2>
          </div>
          <div className="space-y-5">
            {announcements.map((a, idx) => {
              const Icon = a.icon;
              return (
                <div key={idx} className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 flex-shrink-0">
                    <Icon className={`h-5 w-5 ${a.color}`} aria-hidden="true" />
                  </div>
                  <div>
                    <div className="font-bold text-sm text-white">
                      {a.title}
                    </div>
                    <div className="text-sm text-slate-200 mt-1 leading-relaxed">
                      {a.body}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-8 pt-6 border-t border-white/15 flex items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-tiu-saffron hover:text-amber-300 transition-colors"
            >
              {t.announcements.manageCanteen}
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
