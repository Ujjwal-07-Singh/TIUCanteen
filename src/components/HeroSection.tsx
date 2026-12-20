"use client";

import { ArrowRight, Clock, Flame, Monitor, Sparkles, Utensils } from "lucide-react";
import Link from "next/link";

export function HeroSection() {
  return (
    <section
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-tiu-navy via-tiu-blue to-slate-900 px-6 py-12 sm:px-8 lg:px-12 text-white"
    >
      {/* Decorative accent shapes */}
      <div className="absolute -top-20 -left-20 w-64 h-64 bg-tiu-saffron/20 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-tiu-blue/20 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="relative z-10 max-w-5xl mx-auto">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-tiu-saffron backdrop-blur-sm border border-white/10 mb-6">
          <Sparkles className="h-3.5 w-3.5" />
          Techno India University • Beat the Break Rush
        </div>

        <h1
          className="text-3xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl leading-tight mb-6"
        >
          Your Campus Food, Just a Click Away!
        </h1>

        <p className="text-lg sm:text-xl text-slate-200 mb-8 max-w-2xl leading-relaxed">
          Pre-order from class, skip the counter queue, and pick up your meal by
          token during your break. Transparent ₹ prices, live stock, and
          real-time order tracking.
        </p>

        <div className="flex flex-col sm:flex-row gap-4">
          <Link
            href="/#menu"
            className="flex items-center justify-center gap-2 min-h-[56px] px-8 py-3 rounded-xl bg-tiu-saffron text-tiu-navy font-extrabold text-sm sm:text-base shadow-lg shadow-tiu-saffron/25 transition-all hover:bg-amber-400 hover:shadow-tiu-saffron/40 hover:-translate-y-1 active:scale-95"
          >
            Order Now
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/display"
            className="flex items-center justify-center gap-2 min-h-[56px] px-8 py-3 rounded-xl bg-white/10 text-white font-semibold text-sm sm:text-base border border-white/20 backdrop-blur-sm transition-all hover:bg-white/20 hover:-translate-y-1"
          >
            <Monitor className="h-4 w-4" />
            Live Token Board
          </Link>
        </div>

        <div className="mt-10 flex items-center justify-center gap-6 text-xs text-slate-300 sm:text-sm">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-tiu-saffron" />
            <span>Open 10:30 AM – 3:40 PM</span>
          </div>
          <span className="w-px h-4 bg-white/30"></span>
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-tiu-saffron" />
            <span>Break-time slots open now</span>
          </div>
          <span className="w-px h-4 bg-white/30"></span>
          <div className="flex items-center gap-2">
            <Utensils className="h-4 w-4 text-tiu-saffron" />
            <span>Token-based pickup</span>
          </div>
        </div>
      </div>
    </section>
  );
}
