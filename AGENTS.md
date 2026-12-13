# AGENTS.md — TIUCanteen Website

Instructions and architectural blueprint for AI coding agents building **TIUCanteen**, a university canteen web application designed primarily to **eliminate break-time crowds, long queues, and counter bottlenecks**.

---

## 1. Mission & Core Problem

University canteens face extreme traffic spikes during short class breaks (10–20 minutes) and lunch windows. **TIUCanteen** solves break-time overcrowding by shifting ordering out of the physical queue and giving students, kitchen staff, and counters real-time visibility.

Every feature and UI decision should optimize for **speed, queue reduction, and peak-hour throughput**.

---

## 2. Core Crowd-Management Features

Agents implementing this project must prioritize these crowd-control mechanisms:

1. **Break-Time Slot Pre-Ordering (Capacity Throttling)**
   - Students order ahead from classrooms and choose a pickup window (e.g., 5- or 10-minute slots aligned with university break bells).
   - Each slot has a configurable `maxOrders` (or `maxPrepLoad`) cap.
   - Once a slot hits capacity, it automatically locks and suggests the next available slot.
2. **Live Crowd & Wait-Time Meter**
   - Header/banner widget displaying real-time congestion (`Quiet`, `Moderate`, `Busy`, `Peak Rush`) and estimated wait time computed from active pending orders and slot utilization.
3. **Digital Pickup Tokens & Public Display Board**
   - Every confirmed order receives a short, readable token (e.g., `A-104`) and a QR code—eliminating name-shouting and counter crowding.
   - A dedicated `/display` route acts as a kiosk/TV screen showing `Preparing` vs. `Ready for Pickup` tokens in large, high-contrast typography.
4. **Express "Quick-Grab" Lane**
   - Menu items are categorized as `quick_grab` (bottled drinks, packaged snacks, pre-made items; ~1–2 min pickup) vs. `made_to_order` (cooked meals).
   - Express items can be filtered in one tap and routed to an express pickup flow so slow dishes never block fast items.
5. **Batch Prep & Kitchen Queue (`/kitchen`)**
   - Orders are grouped by **upcoming pickup slot**, not just arrival time.
   - Show a live **Batch Prep Summary** per slot (e.g., `12× Veg Sandwich, 8× Cold Coffee for 11:15–11:20`) so kitchen staff can cook in batches before the break bell rings.
   - One-tap status transitions (`Incoming` → `Preparing` → `Ready` → `Picked Up`) and instant **Mark Sold Out** toggles per menu item.
6. **One-Tap Reorder**
   - Returning students can reorder a previous favorite in ≤3 taps during rush windows.

---

## 3. Recommended Tech Stack

Unless the repository already establishes a different stack, scaffold and build with:

- **Framework**: Next.js (App Router) with TypeScript (`strict: true`)
- **Styling**: Tailwind CSS (mobile-first, high-contrast UI)
- **Validation**: Zod for all API payloads, forms, and environment variables
- **Database & ORM**: PostgreSQL or SQLite (development) via Prisma or Drizzle ORM
- **Real-Time Updates**: Server-Sent Events (SSE) or WebSockets (with clean polling fallback) for `/display`, `/kitchen`, and `/orders/[id]`
- **Auth**: Role-based access (`student`, `staff`, `admin`) using university email / Student ID, plus a seeded demo/dev quick-login mode for local testing
- **Payments**: Abstracted payment adapter (Campus Wallet / UPI / Mock Pay) so checkout works locally out of the box

---

## 4. Target Directory Structure

Keep the codebase modular and predictable:

```text
src/
├── app/                    # Next.js App Router pages & API route handlers
│   ├── page.tsx            # Student home: crowd meter, break slot selector, menu
│   ├── cart/               # Cart & pickup slot reservation
│   ├── orders/[id]/        # Live token tracker + QR pickup pass
│   ├── display/            # Public TV/kiosk token board (Preparing / Ready)
│   ├── kitchen/            # Staff queue grouped by slot + batch prep + stock toggles
│   ├── admin/              # Menu CRUD, break-time schedules, slot capacity config
│   └── api/                # REST/SSE endpoints (validated with Zod)
├── components/             # Reusable UI (CrowdMeter, SlotPicker, TokenBadge, MenuCard)
├── lib/                    # Business logic (slot capacity, wait-time estimator, auth)
├── db/                     # Schema, migrations, and seed scripts
└── types/                  # Shared TypeScript interfaces
```

---

## 5. Domain Model & Data Integrity Rules

Core entities to model:
- `User`: `id`, `name`, `email`, `studentId`, `role` (`student` | `staff` | `admin`)
- `MenuItem`: `id`, `name`, `category`, `pricePaiseOrCents`, `prepTimeMins`, `isQuickGrab`, `dietaryTag` (`veg` | `non_veg` | `vegan`), `isAvailable`, `dailyStock`
- `PickupSlot`: `id`, `label`, `startTime`, `endTime`, `maxOrders`, `reservedCount`, `isActive`
- `Order`: `id`, `tokenCode`, `userId`, `slotId`, `status` (`pending` | `preparing` | `ready` | `picked_up` | `cancelled`), `totalAmount`, `createdAt`, `readyAt`
- `OrderItem`: `id`, `orderId`, `menuItemId`, `quantity`, `unitPrice`

### Critical Business Rules
- **Atomic Slot & Stock Reservation**: Checkout MUST check slot capacity, check item availability/stock, increment `reservedCount`, and create the order inside a single **database transaction** to prevent race conditions during break-time spikes.
- **Server-Side Authority**: Never trust client-submitted prices, totals, or slot availability. Always recompute totals and verify capacities on the server.
- **Integer Currency**: Store money as integer minor units (e.g., cents/paise), never floating-point numbers.

---

## 6. UX, Accessibility & Performance Guidelines

- **Mobile-First for Students**: Assume 85%+ of student orders happen on phones while walking between classes. Keep touch targets ≥44px and critical actions thumb-reachable.
- **Glanceable Statuses**: Pair colors with clear labels and icons (`Preparing` = amber, `Ready for Pickup` = emerald, `Sold Out` = muted/disabled).
- **Resilient on Campus Wi-Fi**: Handle slow networks gracefully with clear loading states, idempotency keys on order submission (prevent duplicate orders on double-tap), and automatic reconnection on live token boards.
- **Accessibility**: Use semantic HTML, keyboard navigation, and `aria-live="polite"` on `/display` and order-tracking views.

---

## 7. Build & Development Workflow

When implementing or modifying features in this repository:

1. **Incremental Delivery Order**:
   - **Phase 1 (Foundation)**: Project scaffold, DB schema, realistic university break-slot & menu seed data.
   - **Phase 2 (Student Flow)**: Menu browsing, quick-grab filter, live crowd meter, atomic slot-based checkout, and token pass.
   - **Phase 3 (Crowd Relief Screens)**: `/kitchen` slot-grouped queue + batch prep summary + stock toggles, and `/display` live token board.
   - **Phase 4 (Admin & Polish)**: Break schedule editor, slot capacity tuning, rush-hour analytics, and E2E tests.
2. **Code Quality**:
   - Keep components small and single-purpose; put slot-throttling and wait-time math in pure, unit-tested functions under `src/lib/`.
   - Never commit `.env` secrets or disable TypeScript/lint checks to force a build.
3. **Verification**:
   - After changes, run the project's typecheck, linter, unit tests (specifically testing concurrent slot-cap enforcement and price calculation), and production build before reporting completion.
   - Update this `AGENTS.md` if project commands, ports, or architectural choices evolve.
