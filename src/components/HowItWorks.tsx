"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ShoppingBag,
  Timer,
  UtensilsCrossed,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";

const STEP_ICONS = [UtensilsCrossed, ShoppingBag, Timer, CheckCircle2] as const;

export function HowItWorks() {
  const { t } = useLanguage();

  return (
    <section className="py-16 px-6 sm:px-8 lg:px-12">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl mb-4">
            {t.howItWorks.heading}
          </h2>
          <p className="text-slate-600 max-w-2xl mx-auto">
            {t.howItWorks.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {t.howItWorks.steps.map((step, index) => {
            const Icon = STEP_ICONS[index] ?? UtensilsCrossed;
            const stepNum = index + 1;
            return (
              <div
                key={stepNum}
                className="relative pt-3 flex flex-col items-center gap-3.5 text-center group"
              >
                <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white border-2 border-tiu-navy shadow-sm z-10">
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-br from-tiu-navy to-tiu-blue rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                  ></div>
                  <Icon
                    aria-hidden="true"
                    className="h-6 w-6 text-tiu-navy group-hover:text-white relative z-10"
                  />
                </div>
                <span
                  aria-hidden="true"
                  className="absolute top-0 flex h-6 w-6 items-center justify-center rounded-full bg-tiu-navy text-white text-xs font-black z-20"
                >
                  {stepNum}
                </span>
                <h3 className="text-lg font-bold text-slate-900">
                  {stepNum}. {step.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-16 relative">
          <div
            aria-hidden="true"
            className="absolute -inset-px bg-gradient-to-r from-tiu-navy via-tiu-blue to-slate-900 rounded-2xl blur opacity-20"
          ></div>
          <div className="relative rounded-2xl border border-slate-200 bg-white p-8 sm:p-12 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900 sm:text-2xl">
                  {t.howItWorks.ctaTitle}
                </h3>
                <p className="mt-2 text-slate-600">
                  {t.howItWorks.ctaSubtitle}
                </p>
              </div>
              <Link
                href="/#menu"
                className="flex shrink-0 items-center justify-center gap-2 min-h-[48px] px-7 py-2 rounded-xl bg-tiu-navy text-white font-bold transition-all hover:bg-tiu-blue hover:-translate-y-1"
              >
                {t.howItWorks.orderNow}
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
