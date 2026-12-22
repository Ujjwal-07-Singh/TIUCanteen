"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChefHat,
  Globe,
  Monitor,
  Settings,
  ShoppingBag,
  Ticket,
  UtensilsCrossed,
} from "lucide-react";
import { useCart } from "@/components/CartContext";
import { useLanguage } from "@/components/LanguageContext";
import { SUPPORTED_LOCALES, type Locale } from "@/lib/i18n";
import { formatPricePaise } from "@/lib/pricing";

export function Navbar() {
  const pathname = usePathname();
  const { totalItems, totalPaise, recentOrders, openDrawer } = useCart();
  const { locale, setLocale, t } = useLanguage();

  const studentLinks = [
    { href: "/", label: t.nav.menu, icon: UtensilsCrossed },
    { href: "/orders", label: t.nav.myOrders, icon: Ticket },
    { href: "/display", label: t.nav.liveBoard, icon: Monitor },
  ];

  const activeOrder = recentOrders.find(
    (o) =>
      o.status !== "picked_up" &&
      o.status !== "completed" &&
      o.status !== "cancelled"
  );

  const isStaffRoute =
    pathname.startsWith("/kitchen") || pathname.startsWith("/admin");

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-xl focus:bg-tiu-saffron focus:px-4 focus:py-2.5 focus:text-sm focus:font-extrabold focus:text-tiu-navy focus:shadow-lg"
      >
        {t.nav.skipToMain}
      </a>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-tiu-navy text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          {/* Brand */}
          <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-tiu-saffron font-black text-tiu-navy shadow-sm">
              TIU
            </div>
            <div>
              <div className="text-sm font-extrabold leading-tight tracking-tight sm:text-base">
                TIUCanteen
              </div>
              <div className="hidden text-xs font-medium text-slate-200 sm:block">
                {t.nav.tagline}
              </div>
            </div>
          </Link>

          {/* Primary Student Navigation (Desktop) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {studentLinks.map((link) => {
              const Icon = link.icon;
              const isActive =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-semibold transition ${
                    isActive
                      ? "bg-white text-tiu-navy shadow-sm"
                      : "text-slate-100 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{link.label}</span>
                  {link.href === "/orders" && activeOrder && (
                    <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-xs font-extrabold text-white">
                      {activeOrder.tokenCode}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Cluster: Language + Staff Mode + Quick Tray Button */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="relative flex items-center">
              <label htmlFor="nav-language-select" className="sr-only">
                {t.nav.languageLabel}
              </label>
              <Globe
                aria-hidden="true"
                className="pointer-events-none hidden h-3.5 w-3.5 text-tiu-saffron sm:absolute sm:left-2.5 sm:block"
              />
              <select
                id="nav-language-select"
                aria-label={t.nav.languageLabel}
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
                className="min-h-[44px] rounded-xl border border-white/20 bg-white/10 px-2 text-xs font-bold text-white transition hover:bg-white/20 sm:pl-7 sm:pr-2.5"
              >
                {SUPPORTED_LOCALES.map((loc) => (
                  <option
                    key={loc.code}
                    value={loc.code}
                    className="bg-tiu-navy text-white"
                  >
                    {loc.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="hidden items-center gap-1 rounded-xl bg-white/10 p-1 sm:flex">
              <Link
                href="/kitchen"
                aria-current={pathname.startsWith("/kitchen") ? "page" : undefined}
                className={`flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  pathname.startsWith("/kitchen")
                    ? "bg-white text-tiu-navy"
                    : "text-slate-100 hover:text-white"
                }`}
              >
                <ChefHat className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t.nav.kitchen}
              </Link>
              <Link
                href="/admin"
                aria-current={pathname.startsWith("/admin") ? "page" : undefined}
                className={`flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  pathname.startsWith("/admin")
                    ? "bg-white text-tiu-navy"
                    : "text-slate-100 hover:text-white"
                }`}
              >
                <Settings className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t.nav.admin}
              </Link>
            </div>

            {/* Mobile compact staff link */}
            <Link
              href={isStaffRoute ? "/" : "/kitchen"}
              aria-label={
                isStaffRoute ? t.nav.student : t.nav.staff
              }
              className="flex min-h-[44px] items-center gap-1 rounded-xl bg-white/10 px-2.5 text-xs font-bold text-slate-100 sm:hidden"
            >
              <ChefHat className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isStaffRoute ? t.nav.student : t.nav.staff}</span>
            </Link>

            <button
              type="button"
              onClick={openDrawer}
              aria-label={t.nav.openTrayAria(totalItems)}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-tiu-saffron px-3 text-xs font-extrabold text-tiu-navy shadow-sm transition hover:bg-amber-400"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {totalItems > 0
                  ? `${totalItems} • ${formatPricePaise(totalPaise)}`
                  : t.nav.tray}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden"
      >
        {studentLinks.map((link) => {
          const Icon = link.icon;
          const isActive =
            link.href === "/"
              ? pathname === "/"
              : pathname.startsWith(link.href);

          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-center text-xs font-bold leading-tight ${
                isActive ? "text-tiu-navy" : "text-slate-600"
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">{link.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={openDrawer}
          aria-label={t.nav.openTrayAria(totalItems)}
          className="relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-center text-xs font-bold leading-tight text-tiu-navy"
        >
          <ShoppingBag className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="truncate max-w-full">
            {t.nav.tray} ({totalItems})
          </span>
        </button>
      </nav>
    </>
  );
}
