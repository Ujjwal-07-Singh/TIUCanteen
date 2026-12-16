# TIUCanteen

**Break-Time Pre-Order & Crowd-Management Web App** for Techno India University.

Live Deployment: https://tiucanteen.vercel.app

## Core Features

- **Separate Food & Beverages Sections**: Browse 61 campus items across **Campus Beverages & Mocktails** and **Campus Food Menu** (`Maggi & Combos`, `Rolls, Frankies & Pao`, `Appetizers & Starters`, `Biryani`, `North Indian & Breads`, `Desserts`) with transparent `₹` price tags and food photos.
- **Break-Time Slot Pre-Ordering**: Capped pickup windows (`10:30–10:40`, `11:30–11:40`, `12:30–12:45`, `12:45–13:00`, `14:00–14:10`, `15:30–15:40`) that lock automatically when full and suggest the next open slot.
- **Group Split-Bill & Self-Pay by Card**: Split group orders equally or by individual items before ordering, with per-person `Card`, `UPI`, `Wallet`, or `Counter` self-pay tracking.
- **Live Crowd Meter & Express Quick-Grab Lane**: Real-time congestion (`Quiet` / `Moderate` / `Busy` / `Peak Rush`) and `1–2 min` Quick-Grab filtering.
- **Digital Tokens, Kiosk Board (`/display`) & Kitchen Queue (`/kitchen`)**: Real-time SSE updates, slot-grouped batch prep summaries, and instant Sold Out toggles.

## Tech Stack

- **Next.js 15 (App Router)**, **React 19**, **TypeScript (`strict: true`)**, **Tailwind CSS**
- **Zod** schema validation & integer minor-unit currency (`pricePaise`)
- **Server-Sent Events (SSE)** with polling fallback
- **Vitest** unit tests

## Local Development

```bash
npm install
npm run dev
```

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
