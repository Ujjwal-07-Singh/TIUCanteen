"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChefHat,
  Monitor,
  Settings,
  ShoppingBag,
  Ticket,
  UtensilsCrossed,
} from "lucide-react";
import { useCart } from "@/components/CartContext";
import { formatPricePaise } from "@/lib/pricing";

const STUDENT_LINKS = [
  { href: "/", label: "Menu", icon: UtensilsCrossed },
  { href: "/orders", label: "My Orders", icon: Ticket },
  { href: "/display", label: "Live Board", icon: Monitor },
];

export function Navbar() {
  const pathname = usePathname();
  const { totalItems, totalPaise, recentOrders, openDrawer } = useCart();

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
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-tiu-navy text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-tiu-saffron font-black text-tiu-navy shadow-sm">
              TIU
            </div>
            <div>
              <div className="text-base font-extrabold leading-tight tracking-tight">
                TIUCanteen
              </div>
              <div className="hidden text-[11px] font-medium text-slate-300 sm:block">
                Skip the Break Queue
              </div>
            </div>
          </Link>

          {/* Primary Student Navigation (Desktop) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {STUDENT_LINKS.map((link) => {
              const Icon = link.icon;
              const isActive =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-semibold transition ${
                    isActive
                      ? "bg-white text-tiu-navy shadow-sm"
                      : "text-slate-200 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{link.label}</span>
                  {link.href === "/orders" && activeOrder && (
                    <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                      {activeOrder.tokenCode}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Cluster: Staff Mode + Quick Tray Button */}
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1 rounded-xl bg-white/10 p-1 sm:flex">
              <Link
                href="/kitchen"
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  pathname.startsWith("/kitchen")
                    ? "bg-white text-tiu-navy"
                    : "text-slate-200 hover:text-white"
                }`}
              >
                <ChefHat className="h-3.5 w-3.5" />
                Kitchen
              </Link>
              <Link
                href="/admin"
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  pathname.startsWith("/admin")
                    ? "bg-white text-tiu-navy"
                    : "text-slate-200 hover:text-white"
                }`}
              >
                <Settings className="h-3.5 w-3.5" />
                Admin
              </Link>
            </div>

            {/* Mobile compact staff link */}
            <Link
              href={isStaffRoute ? "/" : "/kitchen"}
              className="flex min-h-[38px] items-center gap-1 rounded-xl bg-white/10 px-2.5 text-xs font-bold text-slate-100 sm:hidden"
            >
              <ChefHat className="h-3.5 w-3.5" />
              <span>{isStaffRoute ? "Student" : "Staff"}</span>
            </Link>

            <button
              type="button"
              onClick={openDrawer}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-tiu-saffron px-3.5 text-xs font-extrabold text-tiu-navy shadow-sm transition hover:bg-amber-400"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{totalItems > 0 ? `${totalItems} • ${formatPricePaise(totalPaise)}` : "Tray"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden"
      >
        {STUDENT_LINKS.map((link) => {
          const Icon = link.icon;
          const isActive =
            link.href === "/"
              ? pathname === "/"
              : pathname.startsWith(link.href);

          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${
                isActive ? "text-tiu-navy" : "text-slate-500"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{link.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={openDrawer}
          className="relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-tiu-navy"
        >
          <ShoppingBag className="h-5 w-5" />
          <span>Tray ({totalItems})</span>
        </button>
      </nav>
    </>
  );
}
