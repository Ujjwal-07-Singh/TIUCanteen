import type { Metadata } from "next";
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
        <CartProvider>
          <Navbar />
          <main className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:pb-12">
            {children}
          </main>
        </CartProvider>
      </body>
    </html>
  );
}
