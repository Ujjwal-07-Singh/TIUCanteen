"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChefHat,
  Monitor,
  Settings,
  ShoppingBag,
  UtensilsCrossed,
} from "lucide-react";
import { useCart } from "@/components/CartContext";

const NAV_LINKS = [
  { href: "/", label: "Order Menu", icon: UtensilsCrossed },
  { href: "/cart", label: "Pre-Order", icon: ShoppingBag },
  { href: "/display", label: "Token Board", icon: Monitor },
  { href: "/kitchen", label: "Kitchen", icon: ChefHat },
  { href: "/admin", label: "Admin", icon: Settings },
];

export function Navbar() {
  const pathname = usePathname();
  const { totalItems } = useCart();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-tiu-navy text-white shadow-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-tiu-saffron font-black text-tiu-navy">
            TIU
          </div>
          <div>
            <div className="text-base font-bold leading-tight tracking-tight">
              TIUCanteen
            </div>
            <div className="text-[11px] font-medium text-slate-300">
              Break-Time Pre-Order &amp; Queue Control
            </div>
          </div>
        </Link>

        <nav className="flex items-center gap-1 overflow-x-auto py-0.5">
          {NAV_LINKS.map((link) => {
            const Icon = link.icon;
            const isActive =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  isActive
                    ? "bg-white text-tiu-navy shadow-sm"
                    : "text-slate-200 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{link.label}</span>
                {link.href === "/cart" && totalItems > 0 && (
                  <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-tiu-saffron px-1.5 text-[11px] font-bold text-tiu-navy">
                    {totalItems}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
