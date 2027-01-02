import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  findCartAvailabilityIssues,
  getItemAvailability,
  LIMITED_STOCK_THRESHOLD,
} from "@/lib/availability";
import { computeBatchPrepSummary, computeCrowdStatus } from "@/lib/crowd";
import {
  BROWSE_CATEGORIES,
  filterMenuItems,
  summarizeBrowseCategories,
  summarizeMenuCategories,
} from "@/lib/menu-filter";
import { distributeEqualSplitPaise, formatPricePaise } from "@/lib/pricing";
import {
  DEFAULT_LOCALE,
  getDictionary,
  isSupportedLocale,
  SUPPORTED_LOCALES,
} from "@/lib/i18n";
import { INITIAL_MENU } from "@/lib/seed";
import { createCanteenStore, SlotFullError, ValidationRuleError } from "@/lib/store";
import {
  CreateMenuItemSchema,
  SplitBillInputSchema,
  ToggleMenuAvailabilitySchema,
  UpdateSlotSchema,
  validateCheckoutSubmission,
} from "@/lib/validation";
import type { MenuItem, PickupSlot } from "@/types/canteen";

const TEST_MENU: MenuItem[] = [
  {
    id: "m-chai",
    name: "Masala Chai",
    description: "Hot chai",
    category: "Beverages & Mocktails",
    pricePaise: 2000,
    prepTimeMins: 1,
    isQuickGrab: true,
    dietaryTag: "veg",
    isAvailable: true,
    dailyStock: 10,
  },
  {
    id: "m-roll",
    name: "Chicken Roll",
    description: "Grilled roll",
    category: "Rolls, Frankies & Pao",
    pricePaise: 9500,
    prepTimeMins: 8,
    isQuickGrab: false,
    dietaryTag: "non_veg",
    isAvailable: true,
    dailyStock: 5,
  },
];

const TEST_SLOTS: PickupSlot[] = [
  {
    id: "s-1",
    label: "12:30 – 12:45",
    breakName: "Lunch Wave 1",
    startTime: "12:30",
    endTime: "12:45",
    maxOrders: 2,
    reservedCount: 1,
    isActive: true,
  },
  {
    id: "s-2",
    label: "12:45 – 13:00",
    breakName: "Lunch Wave 2",
    startTime: "12:45",
    endTime: "13:00",
    maxOrders: 5,
    reservedCount: 0,
    isActive: true,
  },
];

describe("TIUCanteen core crowd, pricing, and reservation logic", () => {
  it("formats integer paise prices cleanly", () => {
    expect(formatPricePaise(2000)).toBe("₹20");
    expect(formatPricePaise(9550)).toBe("₹95.50");
  });

  it("enforces atomic slot capacity and suggests the next open slot when full", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    // Fills slot s-1 from 1/2 to 2/2
    const first = store.createOrder({
      studentName: "Aarav",
      studentId: "TIU01",
      slotId: "s-1",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-chai", quantity: 2 }],
    });

    expect(first.totalPaise).toBe(4000);
    expect(first.isExpress).toBe(true);
    expect(first.tokenCode.startsWith("Q-")).toBe(true);

    // Second order into now-full s-1 must fail without deducting stock
    expect(() =>
      store.createOrder({
        studentName: "Riya",
        studentId: "TIU02",
        slotId: "s-1",
        paymentMethod: "campus_wallet",
        items: [{ menuItemId: "m-roll", quantity: 1 }],
      })
    ).toThrow(SlotFullError);

    try {
      store.createOrder({
        studentName: "Riya",
        studentId: "TIU02",
        slotId: "s-1",
        paymentMethod: "campus_wallet",
        items: [{ menuItemId: "m-roll", quantity: 1 }],
      });
    } catch (err) {
      expect(err).toBeInstanceOf(SlotFullError);
      expect((err as SlotFullError).nextSlot?.id).toBe("s-2");
    }

    const overview = store.getOverview();
    const roll = overview.menu.find((m) => m.id === "m-roll");
    expect(roll?.dailyStock).toBe(5); // untouched after rejected order
  });

  it("deduplicates double-tap submissions using idempotencyKey", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    const o1 = store.createOrder({
      studentName: "Sneha",
      studentId: "TIU03",
      slotId: "s-2",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-roll", quantity: 2 }],
      idempotencyKey: "double-tap-123",
    });

    const o2 = store.createOrder({
      studentName: "Sneha",
      studentId: "TIU03",
      slotId: "s-2",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-roll", quantity: 2 }],
      idempotencyKey: "double-tap-123",
    });

    expect(o2.id).toBe(o1.id);
    const overview = store.getOverview();
    expect(overview.slots.find((s) => s.id === "s-2")?.reservedCount).toBe(1);
    expect(overview.menu.find((m) => m.id === "m-roll")?.dailyStock).toBe(3);
  });

  it("rejects orders for sold-out items", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    store.toggleMenuAvailability("m-chai", { isAvailable: false });

    expect(() =>
      store.createOrder({
        studentName: "Kabir",
        studentId: "TIU04",
        slotId: "s-2",
        paymentMethod: "counter_pay",
        items: [{ menuItemId: "m-chai", quantity: 1 }],
      })
    ).toThrow(ValidationRuleError);
  });

  it("computes batch prep summary and crowd metrics accurately", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    store.createOrder({
      studentName: "Aarav",
      studentId: "TIU01",
      slotId: "s-2",
      paymentMethod: "upi",
      items: [
        { menuItemId: "m-roll", quantity: 2 },
        { menuItemId: "m-chai", quantity: 1 },
      ],
    });
    store.createOrder({
      studentName: "Riya",
      studentId: "TIU02",
      slotId: "s-2",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-roll", quantity: 1 }],
    });

    const overview = store.getOverview();
    const batch = computeBatchPrepSummary(overview.slots, overview.orders);
    expect(batch).toHaveLength(1);
    expect(batch[0].slotId).toBe("s-2");
    expect(batch[0].pendingOrdersCount).toBe(2);
    expect(batch[0].items[0]).toMatchObject({
      menuItemId: "m-roll",
      totalQuantity: 3,
    });

    const crowd = computeCrowdStatus(overview.slots, overview.orders);
    expect(crowd.activeQueueCount).toBe(2);
    expect(crowd.availableSlotsCount).toBe(2);
  });

  it("restores stock and slot capacity when cancelling an active order, and blocks cancelling picked-up orders", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    const order = store.createOrder({
      studentName: "Meera",
      studentId: "TIU05",
      slotId: "s-1",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-roll", quantity: 5 }],
    });

    // All 5 rolls sold out -> auto-unavailable, slot s-1 now 2/2
    let snapshot = store.getOverview();
    expect(snapshot.menu.find((m) => m.id === "m-roll")).toMatchObject({
      dailyStock: 0,
      isAvailable: false,
    });
    expect(snapshot.slots.find((s) => s.id === "s-1")?.reservedCount).toBe(2);

    // Cancel restores both slot capacity and item stock/availability
    store.updateOrderStatus(order.id, "cancelled");
    snapshot = store.getOverview();
    expect(snapshot.menu.find((m) => m.id === "m-roll")).toMatchObject({
      dailyStock: 5,
      isAvailable: true,
    });
    expect(snapshot.slots.find((s) => s.id === "s-1")?.reservedCount).toBe(1);

    // Picked-up orders cannot be cancelled later
    const order2 = store.createOrder({
      studentName: "Arjun",
      studentId: "TIU06",
      slotId: "s-2",
      paymentMethod: "campus_wallet",
      items: [{ menuItemId: "m-chai", quantity: 1 }],
    });
    store.updateOrderStatus(order2.id, "picked_up");
    expect(() => store.updateOrderStatus(order2.id, "cancelled")).toThrow(
      ValidationRuleError
    );
  });

  it("toggleMenuAvailability: zero stock forces isAvailable=false (no fabricated stock)", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    // Marking available with 0 stock must NOT fabricate stock; isAvailable must be false.
    store.toggleMenuAvailability("m-chai", { isAvailable: true, dailyStock: 0 });
    const snapshot = store.getOverview();
    const chai = snapshot.menu.find((m) => m.id === "m-chai");
    expect(chai?.dailyStock).toBe(0);
    expect(chai?.isAvailable).toBe(false);

    // Setting dailyStock to 0 without isAvailable also forces isAvailable=false.
    store.toggleMenuAvailability("m-roll", { dailyStock: 0 });
    const snapshot2 = store.getOverview();
    const roll = snapshot2.menu.find((m) => m.id === "m-roll");
    expect(roll?.dailyStock).toBe(0);
    expect(roll?.isAvailable).toBe(false);

    // Restocking with positive stock and isAvailable=true is consistent.
    store.toggleMenuAvailability("m-chai", { isAvailable: true, dailyStock: 5 });
    const snapshot3 = store.getOverview();
    const chai2 = snapshot3.menu.find((m) => m.id === "m-chai");
    expect(chai2?.dailyStock).toBe(5);
    expect(chai2?.isAvailable).toBe(true);
  });

  it("createOrder: estimatedWaitMins accounts for the new order in the queue", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    // Place two orders into s-2 (capacity 5, reservedCount 0) to build queue pressure.
    store.createOrder({
      studentName: "Aarav",
      studentId: "TIU01",
      slotId: "s-2",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-chai", quantity: 1 }],
    });
    store.createOrder({
      studentName: "Riya",
      studentId: "TIU02",
      slotId: "s-2",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-chai", quantity: 1 }],
    });

    // Place a third order into s-2; queue depth is now 3.
    const order = store.createOrder({
      studentName: "Sneha",
      studentId: "TIU03",
      slotId: "s-2",
      paymentMethod: "campus_wallet",
      items: [{ menuItemId: "m-roll", quantity: 1 }],
    });

    // With 3 active orders in the queue, estimatedWaitMins should reflect queue pressure.
    expect(order.estimatedWaitMins).toBeGreaterThanOrEqual(2);
  });

  it("updateSlot: rejects maxOrders below current reservedCount", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    // s-1 has reservedCount=1, maxOrders=2.
    expect(() =>
      store.updateSlot("s-1", { maxOrders: 0 })
    ).toThrow(ValidationRuleError);

    // Reducing to exactly reservedCount is allowed (not below).
    store.updateSlot("s-1", { maxOrders: 1 });
    const snapshot = store.getOverview();
    expect(snapshot.slots.find((s) => s.id === "s-1")?.maxOrders).toBe(1);

    // Increasing cap is allowed.
    store.updateSlot("s-1", { maxOrders: 10 });
    const snapshot2 = store.getOverview();
    expect(snapshot2.slots.find((s) => s.id === "s-1")?.maxOrders).toBe(10);
  });

  it("computeBatchPrepSummary: skips orders in inactive/paused slots", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    // Place an order in s-1, then pause s-1.
    store.createOrder({
      studentName: "Aarav",
      studentId: "TIU01",
      slotId: "s-1",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-roll", quantity: 1 }],
    });
    store.updateSlot("s-1", { isActive: false });

    const overview = store.getOverview();
    const batch = computeBatchPrepSummary(overview.slots, overview.orders);

    // No active orders should appear because s-1 is paused.
    expect(batch).toHaveLength(0);
  });

  it("formatPricePaise: throws on negative values instead of silently clamping", () => {
    expect(() => formatPricePaise(-100)).toThrow();
    expect(() => formatPricePaise(-5000)).toThrow();
    expect(formatPricePaise(0)).toBe("₹0");
    expect(formatPricePaise(2000)).toBe("₹20");
  });

  it("filters menu items by maxPriceRupees, quickGrabOnly, dietary, and search query", () => {
    const budgetQuickGrab = filterMenuItems(TEST_MENU, {
      maxPriceRupees: 60,
      quickGrabOnly: true,
      dietary: "veg",
      q: "chai",
    });
    expect(budgetQuickGrab).toHaveLength(1);
    expect(budgetQuickGrab[0].id).toBe("m-chai");

    const categories = summarizeMenuCategories(TEST_MENU);
    expect(
      categories.find((c) => c.category === "Beverages & Mocktails")?.totalCount
    ).toBe(1);
    expect(
      categories.find((c) => c.category === "Rolls, Frankies & Pao")?.totalCount
    ).toBe(1);

    expect(filterMenuItems(TEST_MENU, { section: "beverage" })).toHaveLength(1);
    expect(filterMenuItems(TEST_MENU, { section: "food" })).toHaveLength(1);
  });

  it("splits bill equally to the exact paisa and records group member card payments", () => {
    const parts = distributeEqualSplitPaise(10000, 3);
    expect(parts).toEqual([3334, 3333, 3333]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(10000);

    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    const groupOrder = store.createOrder({
      studentName: "Ananya",
      studentId: "TIU10",
      slotId: "s-2",
      paymentMethod: "card",
      items: [
        { menuItemId: "m-roll", quantity: 1 }, // 9500
        { menuItemId: "m-chai", quantity: 1 }, // 2000
      ],
      splitBill: {
        mode: "by_item",
        members: [
          {
            id: "u1",
            name: "Ananya",
            paymentMethod: "card",
            cardLast4: "4242",
            paid: true,
          },
          {
            id: "u2",
            name: "Rohan",
            paymentMethod: "upi",
            paid: true,
          },
        ],
        assignments: {
          "m-roll": "u1",
          "m-chai": "u2",
        },
      },
    });

    expect(groupOrder.totalPaise).toBe(11500);
    expect(groupOrder.splitBill?.shares).toEqual([
      {
        id: "u1",
        name: "Ananya",
        studentId: undefined,
        amountPaise: 9500,
        paymentMethod: "card",
        cardLast4: "4242",
        paid: true,
      },
      {
        id: "u2",
        name: "Rohan",
        studentId: undefined,
        amountPaise: 2000,
        paymentMethod: "upi",
        cardLast4: undefined,
        paid: true,
      },
    ]);
  });

  it("maps all 7 browse categories plus All Items over the existing menu catalog without duplicates", () => {
    const summaries = summarizeBrowseCategories(INITIAL_MENU);
    expect(summaries).toHaveLength(8);
    expect(summaries.map((s) => s.label)).toEqual([
      "All Items",
      "Fast Food",
      "Chinese",
      "Snacks",
      "Sandwiches",
      "Beverages",
      "Meals",
      "Desserts",
    ]);

    for (const cat of BROWSE_CATEGORIES) {
      const filtered = filterMenuItems(INITIAL_MENU, {
        browseCategory: cat.id,
      });
      expect(filtered.length).toBeGreaterThan(0);
    }

    expect(
      filterMenuItems(INITIAL_MENU, { browseCategory: "ALL" })
    ).toHaveLength(INITIAL_MENU.length);
  });

  it("classifies items into Available, Limited Stock, and Sold Out cleanly", () => {
    expect(getItemAvailability({ isAvailable: true, dailyStock: 20 })).toEqual({
      status: "available",
      label: "Available",
      canOrder: true,
      isLimited: false,
      remainingStock: 20,
    });

    expect(
      getItemAvailability({
        isAvailable: true,
        dailyStock: LIMITED_STOCK_THRESHOLD,
      })
    ).toEqual({
      status: "limited_stock",
      label: "Limited Stock",
      canOrder: true,
      isLimited: true,
      remainingStock: LIMITED_STOCK_THRESHOLD,
    });

    expect(getItemAvailability({ isAvailable: true, dailyStock: 0 })).toEqual({
      status: "sold_out",
      label: "Sold Out",
      canOrder: false,
      isLimited: false,
      remainingStock: 0,
    });

    expect(getItemAvailability({ isAvailable: false, dailyStock: 10 })).toEqual({
      status: "sold_out",
      label: "Sold Out",
      canOrder: false,
      isLimited: false,
      remainingStock: 0,
    });
  });

  it("flags unavailable and over-stock cart entries and blocks checkout after admin toggles", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    // Reduce Masala Chai stock below cart quantity (4 -> 2)
    store.toggleMenuAvailability("m-chai", { dailyStock: 2, isAvailable: true });
    // Mark Egg Roll sold out
    store.toggleMenuAvailability("m-roll", { dailyStock: 0, isAvailable: false });

    const menuById = new Map(store.getOverview().menu.map((m) => [m.id, m]));
    const issues = findCartAvailabilityIssues(
      [
        { menuItemId: "m-chai", quantity: 4 },
        { menuItemId: "m-roll", quantity: 1 },
      ],
      menuById
    );

    expect(issues.map((i) => ({ id: i.entry.menuItemId, reason: i.reason, availableStock: i.availableStock }))).toEqual([
      { id: "m-chai", reason: "over_stock", availableStock: 2 },
      { id: "m-roll", reason: "sold_out", availableStock: 0 },
    ]);

    expect(() =>
      store.createOrder({
        studentName: "Aarav",
        studentId: "TIU2401",
        slotId: "s-1",
        paymentMethod: "upi",
        items: [{ menuItemId: "m-roll", quantity: 1 }],
      })
    ).toThrowError(ValidationRuleError);

    // Restocking restores ability to order
    store.toggleMenuAvailability("m-roll", { dailyStock: 15, isAvailable: true });
    const order = store.createOrder({
      studentName: "Aarav",
      studentId: "TIU2401",
      slotId: "s-1",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-roll", quantity: 1 }],
    });
    expect(order.items[0]?.quantity).toBe(1);
  });

  it("assigns valid dish-specific image files on disk to every menu item and browse category", () => {
    const publicDir = path.join(process.cwd(), "public");
    for (const item of INITIAL_MENU) {
      expect(item.imageUrl).toBeTruthy();
      const fullPath = path.join(publicDir, item.imageUrl!.replace(/^\//, ""));
      expect(fs.existsSync(fullPath)).toBe(true);
    }
    for (const cat of BROWSE_CATEGORIES) {
      const fullPath = path.join(publicDir, cat.imageUrl.replace(/^\//, ""));
      expect(fs.existsSync(fullPath)).toBe(true);
    }
  });

  it("supports keyword search, Veg/Non-Veg + category + price range filtering, and High-to-Low sorting together", () => {
    // Keyword search ("chinese noodles") + dietary non_veg + price range
    const chineseQuick = filterMenuItems(INITIAL_MENU, {
      q: "chinese",
      browseCategory: "chinese",
      dietary: "non_veg",
      minPriceRupees: 80,
      maxPriceRupees: 250,
    });
    expect(chineseQuick.length).toBeGreaterThan(0);
    expect(
      chineseQuick.every(
        (m) =>
          m.dietaryTag === "non_veg" &&
          m.pricePaise >= 8000 &&
          m.pricePaise <= 25000
      )
    ).toBe(true);

    // Veg filter includes both veg and vegan items within category + price range
    const vegSnacksUnder150 = filterMenuItems(INITIAL_MENU, {
      browseCategory: "snacks",
      dietary: "veg",
      maxPriceRupees: 150,
      sortBy: "price_asc",
    });
    expect(vegSnacksUnder150.length).toBeGreaterThan(0);
    expect(
      vegSnacksUnder150.every(
        (m) =>
          (m.dietaryTag === "veg" || m.dietaryTag === "vegan") &&
          m.pricePaise <= 15000
      )
    ).toBe(true);
    for (let i = 1; i < vegSnacksUnder150.length; i++) {
      expect(vegSnacksUnder150[i].pricePaise).toBeGreaterThanOrEqual(
        vegSnacksUnder150[i - 1].pricePaise
      );
    }

    // Price: High to Low sorting across available items
    const mealsDesc = filterMenuItems(INITIAL_MENU, {
      browseCategory: "meals",
      availableOnly: true,
      sortBy: "price_desc",
    });
    expect(mealsDesc.length).toBeGreaterThan(1);
    for (let i = 1; i < mealsDesc.length; i++) {
      expect(mealsDesc[i].pricePaise).toBeLessThanOrEqual(
        mealsDesc[i - 1].pricePaise
      );
    }

    // Non-matching search cleanly returns empty list
    expect(
      filterMenuItems(INITIAL_MENU, { q: "sushi-xyz-nonexistent" })
    ).toEqual([]);

    // Zero price cap filters out positive-priced items instead of bypassing filter
    expect(
      filterMenuItems(INITIAL_MENU, { maxPriceRupees: 0 })
    ).toEqual([]);
  });

  it("rejects duplicate split-bill member IDs and maps slot cap violations to HTTP 400", async () => {
    const dupResult = SplitBillInputSchema.safeParse({
      mode: "equal",
      members: [
        { id: "m1", name: "Aarav", paymentMethod: "upi", paid: true },
        { id: "m1", name: "Riya", paymentMethod: "upi", paid: false },
      ],
    });
    expect(dupResult.success).toBe(false);

    const { PATCH } = await import("@/app/api/slots/[id]/route");
    const capRes = await PATCH(
      new Request("http://localhost/api/slots/slot-1230", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maxOrders: 1 }),
      }),
      { params: Promise.resolve({ id: "slot-1230" }) }
    );
    expect(capRes.status).toBe(400);

    const missingRes = await PATCH(
      new Request("http://localhost/api/slots/slot-does-not-exist", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maxOrders: 10 }),
      }),
      { params: Promise.resolve({ id: "slot-does-not-exist" }) }
    );
    expect(missingRes.status).toBe(404);
  });

  it("filters real budget-friendly items accurately under ₹30, ₹50, and ₹100 caps", () => {
    for (const cap of [30, 50, 100]) {
      const items = filterMenuItems(INITIAL_MENU, {
        maxPriceRupees: cap,
        sortBy: "price_asc",
      });
      expect(items.length).toBeGreaterThan(0);
      expect(items.every((m) => m.pricePaise <= cap * 100)).toBe(true);
    }

    const budgetMeals50 = filterMenuItems(INITIAL_MENU, {
      maxPriceRupees: 50,
      section: "food",
    });
    expect(budgetMeals50.some((m) => m.id === "item-plain-maggi")).toBe(true);
    expect(budgetMeals50.every((m) => m.pricePaise <= 5000)).toBe(true);
  });

  it("enforces server-side QR signature, staff PIN auth, Ready status, Completed transition, and single pickup", async () => {
    const { getCanteenStore } = await import("@/lib/store");
    const { getStaffPickupPin } = await import("@/lib/pickup-qr");
    const { POST: createOrderPost } = await import("@/app/api/orders/route");
    const { POST: verifyQrPost } = await import(
      "@/app/api/orders/verify-pickup/route"
    );

    const createRes = await createOrderPost(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: "Meera Nair",
          studentId: "TIU24CSE99",
          slotId: "slot-1245",
          paymentMethod: "upi",
          items: [{ menuItemId: "item-ready-coffee", quantity: 1 }],
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createdJson = (await createRes.json()) as {
      order: { id: string; qrToken?: string; status: string };
    };
    const qrToken = createdJson.order.qrToken!;
    expect(qrToken).toMatch(/^TIUQR1\./);

    // Public overview never leaks secret QR tokens
    const redacted = getCanteenStore()
      .getOverview()
      .orders.find((o) => o.id === createdJson.order.id);
    expect(redacted?.qrToken).toBeUndefined();

    // 1. Unauthorized staff PIN must be rejected (401)
    const unauthRes = await verifyQrPost(
      new Request("http://localhost/api/orders/verify-pickup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrToken, staffPin: "WRONGPIN" }),
      })
    );
    expect(unauthRes.status).toBe(401);

    const staffPin = getStaffPickupPin();

    // 2. Tampered / forged QR payload must be rejected (400)
    const forgedRes = await verifyQrPost(
      new Request("http://localhost/api/orders/verify-pickup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrToken: `${qrToken.slice(0, -4)}0000`,
          staffPin,
        }),
      })
    );
    expect(forgedRes.status).toBe(400);

    // 3. Pending / not-ready order cannot be collected yet (409)
    const notReadyRes = await verifyQrPost(
      new Request("http://localhost/api/orders/verify-pickup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrToken, staffPin }),
      })
    );
    expect(notReadyRes.status).toBe(409);

    // Mark Ready, then scan via authorized staff endpoint -> Completed (200)
    getCanteenStore().updateOrderStatus(createdJson.order.id, "ready");
    const okRes = await verifyQrPost(
      new Request("http://localhost/api/orders/verify-pickup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrToken, staffPin }),
      })
    );
    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as {
      order: { status: string; pickedUpAt?: string };
    };
    expect(okJson.order.status).toBe("completed");
    expect(okJson.order.pickedUpAt).toBeTruthy();

    // 4. Re-scanning the same QR code must be blocked (409 Already Collected)
    const dupRes = await verifyQrPost(
      new Request("http://localhost/api/orders/verify-pickup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrToken, staffPin }),
      })
    );
    expect(dupRes.status).toBe(409);
  });

  it("computes break-slot countdowns and supports admin slot creation and editing", async () => {
    const { computeSlotCountdown } = await import("@/lib/slots");
    const { POST: createSlotPost } = await import("@/app/api/slots/route");
    const { PATCH: patchSlot } = await import("@/app/api/slots/[id]/route");

    const beforeSlot = computeSlotCountdown(
      "12:30 – 12:45",
      new Date(2026, 11, 21, 12, 15, 0)
    );
    expect(beforeSlot?.state).toBe("upcoming");
    expect(beforeSlot?.secondsRemaining).toBe(900);
    expect(beforeSlot?.label).toBe("Starts in 15m 00s");

    const duringSlot = computeSlotCountdown(
      "12:30 – 12:45",
      new Date(2026, 11, 21, 12, 40, 30)
    );
    expect(duringSlot?.state).toBe("active");
    expect(duringSlot?.secondsRemaining).toBe(270);
    expect(duringSlot?.label).toBe("Open now · 4m 30s left");

    const afterSlot = computeSlotCountdown(
      "12:30 – 12:45",
      new Date(2026, 11, 21, 13, 0, 0)
    );
    expect(afterSlot?.state).toBe("ended");

    // Reject invalid end <= start on create
    const badCreate = await createSlotPost(
      new Request("http://localhost/api/slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          breakName: "Invalid Break",
          startTime: "16:30",
          endTime: "16:15",
          maxOrders: 15,
        }),
      })
    );
    expect(badCreate.status).toBe(400);

    // Create valid slot -> 201, then edit breakName/timings -> 200
    const createdRes = await createSlotPost(
      new Request("http://localhost/api/slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          breakName: "Evening Tea",
          startTime: "16:30",
          endTime: "16:45",
          maxOrders: 15,
        }),
      })
    );
    expect(createdRes.status).toBe(201);
    const createdJson = (await createdRes.json()) as {
      slot: { id: string; label: string };
    };
    expect(createdJson.slot.label).toBe("16:30 – 16:45");

    const editedRes = await patchSlot(
      new Request(`http://localhost/api/slots/${createdJson.slot.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          breakName: "Late Tea Break",
          startTime: "16:35",
          endTime: "16:50",
          maxOrders: 22,
          isActive: false,
        }),
      }),
      { params: Promise.resolve({ id: createdJson.slot.id }) }
    );
    expect(editedRes.status).toBe(200);
    const editedJson = (await editedRes.json()) as {
      slot: { label: string; breakName: string; isActive: boolean; maxOrders: number };
    };
    expect(editedJson.slot).toMatchObject({
      label: "16:35 – 16:50",
      breakName: "Late Tea Break",
      isActive: false,
      maxOrders: 22,
    });
  });

  it("scopes idempotency keys by studentId and ignores cancelled orders", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    const first = store.createOrder({
      studentName: "Aarav",
      studentId: "TIU-101",
      slotId: "s-2",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-chai", quantity: 1 }],
      idempotencyKey: "shared-key-1",
    });

    // Different student using the same key gets their own distinct order
    const secondStudent = store.createOrder({
      studentName: "Diya",
      studentId: "TIU-202",
      slotId: "s-2",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-chai", quantity: 1 }],
      idempotencyKey: "shared-key-1",
    });
    expect(secondStudent.id).not.toBe(first.id);
    expect(secondStudent.studentId).toBe("TIU-202");

    // Cancelling first lets the same student retry with that key cleanly
    store.updateOrderStatus(first.id, "cancelled");
    const retried = store.createOrder({
      studentName: "Aarav",
      studentId: "TIU-101",
      slotId: "s-2",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-chai", quantity: 1 }],
      idempotencyKey: "shared-key-1",
    });
    expect(retried.id).not.toBe(first.id);
  });

  it("enforces the 20-unit per-item limit after merging duplicate lines", () => {
    const highStockMenu: MenuItem[] = [
      { ...TEST_MENU[0], dailyStock: 50 },
    ];
    const store = createCanteenStore({
      menu: highStockMenu,
      slots: TEST_SLOTS,
      orders: [],
    });

    expect(() =>
      store.createOrder({
        studentName: "Aarav",
        studentId: "TIU-103",
        slotId: "s-2",
        paymentMethod: "upi",
        items: [
          { menuItemId: "m-chai", quantity: 15 },
          { menuItemId: "m-chai", quantity: 10 },
        ],
      })
    ).toThrow(ValidationRuleError);
  });

  it("rejects backward order status regressions while permitting forward steps", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });
    const order = store.createOrder({
      studentName: "Riya",
      studentId: "TIU-104",
      slotId: "s-2",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-chai", quantity: 1 }],
    });

    const preparing = store.updateOrderStatus(order.id, "preparing");
    expect(preparing.status).toBe("preparing");
    expect(() => store.updateOrderStatus(order.id, "pending")).toThrow(
      ValidationRuleError
    );

    const ready = store.updateOrderStatus(order.id, "ready");
    expect(ready.status).toBe("ready");
    expect(() => store.updateOrderStatus(order.id, "preparing")).toThrow(
      ValidationRuleError
    );
  });

  it("rejects duplicate pickup slot windows on create and update", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    expect(() =>
      store.createSlot({
        breakName: "Duplicate Break",
        startTime: "12:30",
        endTime: "12:45",
        maxOrders: 10,
      })
    ).toThrow(ValidationRuleError);

    expect(() =>
      store.updateSlot("s-2", {
        startTime: "12:30",
        endTime: "12:45",
      })
    ).toThrow(ValidationRuleError);
  });

  it("rejects empty menu availability patches and partial split card digits", () => {
    const emptyPatch = ToggleMenuAvailabilitySchema.safeParse({});
    expect(emptyPatch.success).toBe(false);

    expect(
      validateCheckoutSubmission({
        studentName: "   ",
        studentId: "TIU-1",
        splitEnabled: false,
        splitMembers: [],
      })
    ).toContain("full name");

    expect(
      validateCheckoutSubmission({
        studentName: "Ankit Sen",
        studentId: "TIU-24-001",
        paymentMethod: "card",
        cardLast4: "12",
        splitEnabled: false,
        splitMembers: [],
      })
    ).toContain("4 digits");

    expect(
      validateCheckoutSubmission({
        studentName: "Ankit Sen",
        studentId: "TIU-24-001",
        splitEnabled: true,
        splitMembers: [
          { name: "Friend", paymentMethod: "card", cardLast4: "4" },
        ],
      })
    ).toContain("4 digits");
  });

  it("provides English default, Hindi, and Bengali UI dictionaries and localized validation", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(SUPPORTED_LOCALES.map((l) => l.code)).toEqual(["en", "hi", "bn"]);
    expect(isSupportedLocale("hi")).toBe(true);
    expect(isSupportedLocale("bn")).toBe(true);
    expect(isSupportedLocale("fr")).toBe(false);

    const en = getDictionary("en");
    const hi = getDictionary("hi");
    const bn = getDictionary("bn");

    expect(en.nav.menu).toBe("Menu");
    expect(hi.nav.menu).toBe("मेनू");
    expect(bn.nav.menu).toBe("মেনু");
    expect(hi.card.addToCart).not.toBe(en.card.addToCart);
    expect(bn.card.addToCart).not.toBe(en.card.addToCart);

    expect(
      validateCheckoutSubmission({
        studentName: "",
        studentId: "TIU-24-001",
        splitEnabled: false,
        splitMembers: [],
        locale: "hi",
      })
    ).toBe(hi.validation.nameMin);

    expect(
      validateCheckoutSubmission({
        studentName: "Ankit",
        studentId: "1",
        splitEnabled: false,
        splitMembers: [],
        locale: "bn",
      })
    ).toBe(bn.validation.idMin);
  });

  it("prevents tokenCode collisions, validates imageUrl/empty slot patches, and keeps addMenuItem IDs unique", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [
        {
          id: "ord-high-120",
          tokenCode: "A-120",
          studentName: "Prior Student",
          studentId: "TIU-120",
          slotId: "s-2",
          slotLabel: "12:45 – 13:00",
          status: "pending",
          isExpress: false,
          paymentMethod: "upi",
          totalPaise: 2000,
          estimatedWaitMins: 2,
          items: [
            {
              id: "oi-1",
              menuItemId: "m-chai",
              name: "Masala Chai",
              quantity: 1,
              unitPricePaise: 2000,
              isQuickGrab: true,
            },
          ],
          createdAt: new Date().toISOString(),
        },
      ],
    });

    const nextOrder = store.createOrder({
      studentName: "New Student",
      studentId: "TIU-121",
      slotId: "s-2",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-chai", quantity: 1 }],
    });
    expect(nextOrder.tokenCode).toBe("Q-121");

    const badImg = CreateMenuItemSchema.safeParse({
      name: "Test Dish",
      description: "Fresh test dish",
      category: "Desserts",
      priceRupees: 40,
      prepTimeMins: 5,
      isQuickGrab: false,
      dietaryTag: "veg",
      dailyStock: 10,
      imageUrl: "https://unconfigured.example/pic.jpg",
    });
    expect(badImg.success).toBe(false);

    expect(UpdateSlotSchema.safeParse({}).success).toBe(false);

    const a = store.addMenuItem({
      name: "चाय",
      description: "Hot tea",
      category: "Beverages & Mocktails",
      pricePaise: 2000,
      prepTimeMins: 2,
      isQuickGrab: true,
      dietaryTag: "veg",
      isAvailable: true,
      dailyStock: 10,
    });
    const b = store.addMenuItem({
      name: "चाय",
      description: "Hot tea 2",
      category: "Beverages & Mocktails",
      pricePaise: 2000,
      prepTimeMins: 2,
      isQuickGrab: true,
      dietaryTag: "veg",
      isAvailable: true,
      dailyStock: 10,
    });
    expect(a.id).toMatch(/^item-item-/);
    expect(a.id).not.toBe(b.id);
  });

  it("excludes paused slots from crowd queue math, sorts batch prep chronologically, and avoids slot ID collisions", () => {
    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: TEST_SLOTS,
      orders: [],
    });

    // Order placed into later slot s-2 (12:45) first, then earlier slot s-1 (12:30)
    store.createOrder({
      studentName: "Late Order",
      studentId: "TIU-201",
      slotId: "s-2",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-chai", quantity: 1 }],
    });
    store.createOrder({
      studentName: "Early Order",
      studentId: "TIU-202",
      slotId: "s-1",
      paymentMethod: "upi",
      items: [{ menuItemId: "m-chai", quantity: 1 }],
    });

    const overviewBefore = store.getOverview();
    const batches = computeBatchPrepSummary(
      overviewBefore.slots,
      overviewBefore.orders
    );
    expect(batches.map((b) => b.slotId)).toEqual(["s-1", "s-2"]);
    expect(overviewBefore.crowd.activeQueueCount).toBe(2);

    // Pausing s-1 removes its queued order from crowd activeQueueCount
    store.updateSlot("s-1", { isActive: false });
    const overviewAfter = store.getOverview();
    expect(overviewAfter.crowd.activeQueueCount).toBe(1);

    // Two slots sharing startTime created in rapid succession receive unique IDs
    const sA = store.createSlot({
      breakName: "Short Tea A",
      startTime: "16:30",
      endTime: "16:40",
      maxOrders: 10,
    });
    const sB = store.createSlot({
      breakName: "Short Tea B",
      startTime: "16:30",
      endTime: "16:45",
      maxOrders: 10,
    });
    expect(sA.id).not.toBe(sB.id);
  });

  it("clamps negative maxPriceRupees instead of returning the full menu", () => {
    expect(filterMenuItems(INITIAL_MENU, { maxPriceRupees: -5 })).toEqual([]);
    expect(filterMenuItems(INITIAL_MENU, { maxPriceRupees: 0 })).toEqual([]);
    const lowCap = filterMenuItems(INITIAL_MENU, {
      minPriceRupees: 0,
      maxPriceRupees: 25,
    });
    expect(lowCap.length).toBeGreaterThan(0);
    expect(lowCap.every((item) => item.pricePaise <= 2500)).toBe(true);
  });

  it("redacts qrToken from order status/pickup updates and ignores blank menu price params", async () => {
    const { POST: createOrderPost } = await import("@/app/api/orders/route");
    const { PATCH: patchOrder } = await import("@/app/api/orders/[id]/route");
    const { POST: verifyQrPost } = await import(
      "@/app/api/orders/verify-pickup/route"
    );
    const { GET: getMenu } = await import("@/app/api/menu/route");
    const { getCanteenStore } = await import("@/lib/store");
    const { getStaffPickupPin } = await import("@/lib/pickup-qr");

    const createRes = await createOrderPost(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: "Riya Sen",
          studentId: "TIU-555",
          slotId: getCanteenStore().getOverview().slots[0].id,
          paymentMethod: "upi",
          items: [{ menuItemId: "item-ready-coffee", quantity: 1 }],
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      order: { id: string; qrToken?: string };
    };
    const qrToken = created.order.qrToken!;
    expect(qrToken).toMatch(/^TIUQR1\./);

    const readyRes = await patchOrder(
      new Request(`http://localhost/api/orders/${created.order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ready" }),
      }),
      { params: Promise.resolve({ id: created.order.id }) }
    );
    expect(readyRes.status).toBe(200);
    const readyJson = (await readyRes.json()) as {
      order: { qrToken?: string };
    };
    expect(readyJson.order.qrToken).toBeUndefined();

    const verifyRes = await verifyQrPost(
      new Request("http://localhost/api/orders/verify-pickup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrToken, staffPin: getStaffPickupPin() }),
      })
    );
    expect(verifyRes.status).toBe(200);
    const verifyJson = (await verifyRes.json()) as {
      order: { qrToken?: string };
    };
    expect(verifyJson.order.qrToken).toBeUndefined();

    const blankMaxRes = await getMenu(
      new Request("http://localhost/api/menu?maxPrice=%20")
    );
    expect(blankMaxRes.status).toBe(200);
    const blankMaxJson = (await blankMaxRes.json()) as {
      items: unknown[];
    };
    expect(blankMaxJson.items.length).toBe(
      getCanteenStore().getOverview().menu.length
    );
  });

  it("trims studentName and studentId cleanly inside store.createOrder", () => {
    const store = createCanteenStore();
    const openSlot = store.getOverview().slots[0];
    const order = store.createOrder({
      studentName: "  Ananya Bose  ",
      studentId: "  tiu-990  ",
      slotId: openSlot.id,
      paymentMethod: "upi",
      items: [{ menuItemId: "item-ready-coffee", quantity: 1 }],
    });

    expect(order.studentName).toBe("Ananya Bose");
    expect(order.studentId).toBe("TIU-990");
  });

  it("keeps custom Maggi & Combos items discoverable, trims split studentIds, and clamps cancelled stock to 500", () => {
    const store = createCanteenStore({
      menu: [
        {
          id: "item-custom-combo",
          name: "Chef Special Pasta Combo",
          description: "Baked penne pasta with garlic bread.",
          category: "Maggi & Combos",
          pricePaise: 12000,
          prepTimeMins: 6,
          isQuickGrab: false,
          dietaryTag: "veg",
          isAvailable: true,
          dailyStock: 498,
        },
      ],
      slots: TEST_SLOTS,
      orders: [],
    });

    expect(
      filterMenuItems(store.getOverview().menu, { browseCategory: "fast_food" })
    ).toHaveLength(1);

    const order = store.createOrder({
      studentName: "Rohan",
      studentId: "TIU-777",
      slotId: "s-1",
      paymentMethod: "upi",
      items: [{ menuItemId: "item-custom-combo", quantity: 5 }],
      splitBill: {
        mode: "equal",
        members: [
          { id: "m-1", name: "Rohan", studentId: "  tiu-777 ", paymentMethod: "upi", paid: true },
          { id: "m-2", name: "Kabir", studentId: "   ", paymentMethod: "card", paid: false },
        ],
      },
    });
    expect(order.splitBill?.shares[0]?.studentId).toBe("TIU-777");
    expect(order.splitBill?.shares[1]?.studentId).toBeUndefined();

    // Admin tops stock back to 500 before cancellation; cancelling must stay <= 500
    store.toggleMenuAvailability("item-custom-combo", { dailyStock: 500 });
    store.updateOrderStatus(order.id, "cancelled");
    const restored = store.getOverview().menu.find((m) => m.id === "item-custom-combo");
    expect(restored?.dailyStock).toBe(500);
  });

  it("rejects empty/negative/out-of-range store mutations, guards inverted countdowns, and tie-breaks slots by endTime", async () => {
    const { computeSlotCountdown } = await import("@/lib/slots");
    const store = createCanteenStore({ menu: TEST_MENU, slots: [], orders: [] });

    const sLateEnd = store.createSlot({
      breakName: "Same Start B",
      startTime: "16:30",
      endTime: "16:45",
      maxOrders: 10,
    });
    const sEarlyEnd = store.createSlot({
      breakName: "Same Start A",
      startTime: "16:30",
      endTime: "16:40",
      maxOrders: 10,
    });
    expect(store.getOverview().slots.map((s) => s.id)).toEqual([
      sEarlyEnd.id,
      sLateEnd.id,
    ]);

    expect(() =>
      store.createOrder({
        studentName: "Aarav",
        studentId: "TIU-10",
        slotId: sEarlyEnd.id,
        paymentMethod: "upi",
        items: [],
      })
    ).toThrowError(ValidationRuleError);

    expect(() =>
      store.createOrder({
        studentName: "Aarav",
        studentId: "TIU-10",
        slotId: sEarlyEnd.id,
        paymentMethod: "upi",
        items: [{ menuItemId: "m-chai", quantity: -2 }],
      })
    ).toThrowError(ValidationRuleError);

    expect(() =>
      store.toggleMenuAvailability("m-chai", { dailyStock: -1 })
    ).toThrowError(ValidationRuleError);

    expect(() =>
      store.createSlot({
        breakName: "Invalid Cap",
        startTime: "17:00",
        endTime: "17:15",
        maxOrders: 0,
      })
    ).toThrowError(ValidationRuleError);

    expect(
      computeSlotCountdown(
        { startTime: "15:00", endTime: "14:00" },
        new Date(2026, 11, 21, 14, 30, 0)
      )
    ).toBeNull();
  });

  it("sorts unsorted seed slots chronologically, validates addMenuItem bounds, and checks max lengths/split member count", async () => {
    const { validateCheckoutSubmission } = await import("@/lib/validation");

    const store = createCanteenStore({
      menu: TEST_MENU,
      slots: [
        {
          id: "late",
          label: "15:00 – 15:15",
          breakName: "Late",
          startTime: "15:00",
          endTime: "15:15",
          maxOrders: 10,
          reservedCount: 0,
          isActive: true,
        },
        {
          id: "early",
          label: "11:00 – 11:15",
          breakName: "Early",
          startTime: "11:00",
          endTime: "11:15",
          maxOrders: 10,
          reservedCount: 0,
          isActive: true,
        },
      ],
      orders: [],
    });

    expect(store.getOverview().slots.map((s) => s.id)).toEqual([
      "early",
      "late",
    ]);

    expect(() =>
      store.addMenuItem({
        name: "Invalid Freebie",
        description: "Test zero price item",
        category: "Beverages & Mocktails",
        pricePaise: 0,
        prepTimeMins: 1,
        isQuickGrab: true,
        dietaryTag: "veg",
        isAvailable: true,
        dailyStock: 10,
      })
    ).toThrowError(ValidationRuleError);

    expect(
      validateCheckoutSubmission({
        studentName: "A".repeat(61),
        studentId: "TIU-101",
        paymentMethod: "upi",
        splitEnabled: false,
        splitMembers: [],
      })
    ).toMatch(/60/);

    expect(
      validateCheckoutSubmission({
        studentName: "Aarav",
        studentId: "TIU-101",
        paymentMethod: "upi",
        splitEnabled: true,
        splitMembers: [{ name: "Aarav", paymentMethod: "upi" }],
      })
    ).toMatch(/2/);
  });

  it("enforces store-level student/split guards and matches both completed and picked_up via GET /api/orders?status=completed", async () => {
    const { GET: getOrders } = await import("@/app/api/orders/route");
    const { getCanteenStore } = await import("@/lib/store");
    const store = createCanteenStore({ menu: TEST_MENU, slots: TEST_SLOTS, orders: [] });

    expect(() =>
      store.createOrder({
        studentName: "A",
        studentId: "TIU-101",
        slotId: "s-1",
        paymentMethod: "upi",
        items: [{ menuItemId: "m-chai", quantity: 1 }],
      })
    ).toThrowError(ValidationRuleError);

    expect(() =>
      store.createOrder({
        studentName: "Aarav",
        studentId: "TIU-101",
        slotId: "s-1",
        paymentMethod: "upi",
        items: [{ menuItemId: "m-chai", quantity: 1 }],
        splitBill: {
          mode: "equal",
          members: [{ id: "m-1", name: "Aarav", paymentMethod: "upi", paid: true }],
        },
      })
    ).toThrowError(ValidationRuleError);

    const globalStore = getCanteenStore();
    const openSlot = globalStore.getOverview().slots[0];
    const legacyPickedUp = globalStore.createOrder({
      studentName: "Mira Sen",
      studentId: "TIU-COLLECTED-TEST",
      slotId: openSlot.id,
      paymentMethod: "upi",
      items: [{ menuItemId: "item-ready-coffee", quantity: 1 }],
    });
    globalStore.updateOrderStatus(legacyPickedUp.id, "picked_up");

    const completedRes = await getOrders(
      new Request(
        "http://localhost/api/orders?status=completed&studentId=TIU-COLLECTED-TEST"
      )
    );
    expect(completedRes.status).toBe(200);
    const completedJson = (await completedRes.json()) as {
      orders: Array<{ id: string }>;
    };
    expect(completedJson.orders.some((o) => o.id === legacyPickedUp.id)).toBe(
      true
    );
  });
});
