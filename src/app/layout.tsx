import type { Metadata } from "next";
import { CartDrawer } from "@/components/CartDrawer";
import { CartProvider } from "@/components/CartContext";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "TIUCanteen — Break-Time Pre-Order & Live Queue",
  description:
    "Skip the break-time canteen crowd at Techno India University. Browse live menu prices, reserve a break pickup slot, and track your digital food token.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-xl focus:bg-tiu-saffron focus:px-4 focus:py-2.5 focus:text-sm focus:font-extrabold focus:text-tiu-navy focus:shadow-lg"
        >
          Skip to main content
        </a>
        <CartProvider>
          <Navbar />
          <CartDrawer />
          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto max-w-6xl px-4 pb-28 pt-5 outline-none sm:pb-14"
          >
            {children}
          </main>
        </CartProvider>
      </body>
    </html>
  );
}
