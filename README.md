# TIUCanteen

**Break-Time Pre-Order & Crowd-Management Web App** for Techno India University.

Live Deployment: https://tiucanteen.vercel.app

## Core Features

- **Separate Food & Beverages Sections**: Browse 61 campus items across **Campus Beverages & Mocktails** and **Campus Food Menu** (`Maggi & Combos`, `Rolls, Frankies & Pao`, `Appetizers & Starters`, `Biryani`, `North Indian & Breads`, `Desserts`) with transparent `₹` price tags and food photos.
- **Break-Time Slot Pre-Ordering**: Capped pickup windows (`10:30–10:40`, `11:30–11:40`, `12:30–12:45`, `12:45–13:00`, `14:00–14:10`, `15:30–15:40`) that lock automatically when full and suggest the next open slot.
- **Group Split-Bill & Self-Pay by Card**: Split group orders equally or by individual items before ordering, with per-person `Card`, `UPI`, `Wallet`, or `Counter` self-pay tracking.
- **Live Crowd Meter & Express Quick-Grab Lane**: Real-time congestion (`Quiet` / `Moderate` / `Busy` / `Peak Rush`) and `1–2 min` Quick-Grab filtering.
- **Availability Indicators & Budget-Friendly Meals**: Real-time `Available` / `Limited Stock` / `Sold Out` badges across storefront & `/admin`, plus a `Budget-Friendly Meals` section under `₹30`, `₹50`, and `₹100` limits and multi-filter food discovery (`Search`, `Veg/Non-Veg`, `Price Range`, `Sort`).
- **QR-Based Order Pickup (`/orders/[id]` & `/kitchen`)**: Server-signed HMAC-SHA256 QR tokens per confirmed order, authorized staff PIN verification (`POST /api/orders/verify-pickup`), Ready-status enforcement, duplicate-pickup prevention, and automatic `Completed` status transition.
- **Digital Tokens, Kiosk Board (`/display`) & Kitchen Queue (`/kitchen`)**: Real-time SSE updates, slot-grouped batch prep summaries, and instant Sold Out toggles.
- **Multilingual & Accessible UI**: Switch between **English** (default), **Hindi (`हिन्दी`)**, and **Bengali (`বাংলা`)** with persistent language preferences, visible keyboard focus indicators, and screen-reader live updates.

## Environment Variables (Optional in Local Dev)

- `CANTEEN_QR_SECRET`: HMAC-SHA256 signing secret for order pickup QR payloads (falls back to a process-local random secret in dev).
- `STAFF_PICKUP_PIN`: Authorized canteen counter PIN required by `POST /api/orders/verify-pickup` (defaults to `TIUSTAFF24` in demo mode).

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

## App Routes

- `/`: Student storefront, crowd meter, break-slot selector, filters, and quick reorder
- `/cart`: Cart review, split-bill allocation, and atomic slot checkout
- `/orders`: Student order history, ID lookup, and quick reorder
- `/orders/[id]`: Live order status tracker and signed QR pickup pass
- `/display`: Public kiosk/TV pickup board (`Preparing` vs. `Ready`)
- `/kitchen`: Staff slot-grouped queue, batch prep summary, stock toggles, and QR scanner
- `/admin`: Menu CRUD, break-time slot configuration, and rush analytics

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
