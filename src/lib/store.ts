import { computeCrowdStatus, findNextAvailableSlot } from "@/lib/crowd";
import {
  calculateServerOrderTotals,
  computeAuthoritativeSplitShares,
} from "@/lib/pricing";
import {
  createInitialOrders,
  INITIAL_MENU,
  INITIAL_SLOTS,
} from "@/lib/seed";
import type {
  CanteenOverview,
  MenuItem,
  Order,
  OrderStatus,
  PaymentMethod,
  PickupSlot,
  SplitBillMode,
  SplitBillSummary,
} from "@/types/canteen";

export class SlotFullError extends Error {
  nextSlot: PickupSlot | null;
  constructor(message: string, nextSlot: PickupSlot | null) {
    super(message);
    this.name = "SlotFullError";
    this.nextSlot = nextSlot;
  }
}

export class ValidationRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationRuleError";
  }
}

export interface CreateOrderInput {
  studentName: string;
  studentId: string;
  slotId: string;
  paymentMethod: PaymentMethod;
  items: Array<{ menuItemId: string; quantity: number }>;
  splitBill?: {
    mode: SplitBillMode;
    members: Array<{
      id: string;
      name: string;
      studentId?: string;
      paymentMethod: PaymentMethod;
      cardLast4?: string;
      paid: boolean;
    }>;
    assignments?: Record<string, string>;
  };
  idempotencyKey?: string;
}

type StoreListener = (overview: CanteenOverview) => void;

export interface CanteenStore {
  getOverview: () => CanteenOverview;
  getOrderById: (id: string) => Order | null;
  createOrder: (input: CreateOrderInput) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Order;
  toggleMenuAvailability: (
    menuItemId: string,
    patch: { isAvailable?: boolean; dailyStock?: number }
  ) => MenuItem;
  addMenuItem: (item: Omit<MenuItem, "id">) => MenuItem;
  updateSlot: (
    slotId: string,
    patch: { maxOrders?: number; isActive?: boolean }
  ) => PickupSlot;
  subscribe: (listener: StoreListener) => () => void;
}

export function createCanteenStore(seed?: {
  menu?: MenuItem[];
  slots?: PickupSlot[];
  orders?: Order[];
}): CanteenStore {
  const menu: MenuItem[] = structuredClone(seed?.menu ?? INITIAL_MENU);
  const slots: PickupSlot[] = structuredClone(seed?.slots ?? INITIAL_SLOTS);
  const orders: Order[] = structuredClone(
    seed?.orders ?? createInitialOrders()
  );
  const listeners = new Set<StoreListener>();
  let tokenCounter = 105 + orders.length;

  function buildOverview(): CanteenOverview {
    return {
      menu: structuredClone(menu),
      slots: structuredClone(slots),
      crowd: computeCrowdStatus(slots, orders),
      orders: structuredClone(orders),
      updatedAt: new Date().toISOString(),
    };
  }

  function notify() {
    if (listeners.size === 0) return;
    const snapshot = buildOverview();
    for (const listener of listeners) {
      try {
        listener(snapshot);
      } catch {
        // Ignore disconnected stream listeners
      }
    }
  }

  return {
    getOverview() {
      return buildOverview();
    },

    getOrderById(id: string) {
      const found = orders.find((o) => o.id === id);
      return found ? structuredClone(found) : null;
    },

    createOrder(input: CreateOrderInput) {
      // Idempotency guard against double-tap submissions on campus Wi-Fi
      if (input.idempotencyKey) {
        const existing = orders.find(
          (o) => o.idempotencyKey === input.idempotencyKey
        );
        if (existing) {
          return structuredClone(existing);
        }
      }

      const slot = slots.find((s) => s.id === input.slotId);
      if (!slot) {
        throw new ValidationRuleError("Selected pickup slot does not exist.");
      }
      if (!slot.isActive) {
        throw new ValidationRuleError(
          `Pickup slot ${slot.label} is currently paused.`
        );
      }
      if (slot.reservedCount >= slot.maxOrders) {
        const nextSlot = findNextAvailableSlot(slots);
        throw new SlotFullError(
          `Pickup slot ${slot.label} is full (${slot.reservedCount}/${slot.maxOrders}).`,
          nextSlot ? structuredClone(nextSlot) : null
        );
      }

      // Merge duplicate item IDs cleanly before atomic check
      const mergedQuantities = new Map<string, number>();
      for (const line of input.items) {
        mergedQuantities.set(
          line.menuItemId,
          (mergedQuantities.get(line.menuItemId) ?? 0) + line.quantity
        );
      }
      const normalizedItems = Array.from(mergedQuantities.entries()).map(
        ([menuItemId, quantity]) => ({ menuItemId, quantity })
      );

      const catalogById = new Map(menu.map((m) => [m.id, m]));

      // Validate availability & stock BEFORE mutating any state (transactional all-or-nothing)
      for (const req of normalizedItems) {
        const item = catalogById.get(req.menuItemId);
        if (!item) {
          throw new ValidationRuleError(
            `Menu item "${req.menuItemId}" was not found.`
          );
        }
        if (!item.isAvailable || item.dailyStock <= 0) {
          throw new ValidationRuleError(`${item.name} is currently sold out.`);
        }
        if (item.dailyStock < req.quantity) {
          throw new ValidationRuleError(
            `Only ${item.dailyStock} left for ${item.name}.`
          );
        }
      }

      const { lines, totalPaise, isExpress, maxPrepMins } =
        calculateServerOrderTotals(normalizedItems, catalogById);

      // Commit atomic mutations: decrement stock, increment slot reservedCount, create order
      for (const line of lines) {
        line.menuItem.dailyStock -= line.quantity;
        if (line.menuItem.dailyStock <= 0) {
          line.menuItem.dailyStock = 0;
          line.menuItem.isAvailable = false;
        }
      }
      slot.reservedCount += 1;

      tokenCounter += 1;
      const prefix = isExpress ? "Q" : "A";
      const tokenCode = `${prefix}-${tokenCounter}`;

      let splitBill: SplitBillSummary | undefined;
      if (input.splitBill) {
        const sharesByMember = computeAuthoritativeSplitShares({
          mode: input.splitBill.mode,
          members: input.splitBill.members,
          lines,
          assignments: input.splitBill.assignments ?? {},
          totalPaise,
        });
        splitBill = {
          mode: input.splitBill.mode,
          shares: input.splitBill.members.map((m) => ({
            id: m.id,
            name: m.name,
            studentId: m.studentId?.toUpperCase(),
            amountPaise: sharesByMember.get(m.id) ?? 0,
            paymentMethod: m.paymentMethod,
            cardLast4: m.cardLast4,
            paid: m.paid,
          })),
        };
      }

      // Build the order first so the crowd calculation includes it,
      // giving the customer an accurate estimated wait time.
      const newOrder: Order = {
        id: `ord-${Date.now()}-${tokenCounter}`,
        tokenCode,
        studentName: input.studentName,
        studentId: input.studentId.toUpperCase(),
        slotId: slot.id,
        slotLabel: slot.label,
        status: "pending",
        isExpress,
        paymentMethod: input.paymentMethod,
        totalPaise,
        estimatedWaitMins: 0, // placeholder, filled below
        items: lines.map((line, idx) => ({
          id: `oi-${tokenCounter}-${idx + 1}`,
          menuItemId: line.menuItem.id,
          name: line.menuItem.name,
          quantity: line.quantity,
          unitPricePaise: line.menuItem.pricePaise,
          isQuickGrab: line.menuItem.isQuickGrab,
        })),
        ...(splitBill ? { splitBill } : {}),
        idempotencyKey: input.idempotencyKey,
        createdAt: new Date().toISOString(),
      };

      // Include the new order in the crowd calc so estimatedWaitMins reflects
      // the real queue depth after this order is placed.
      const crowd = computeCrowdStatus(slots, [...orders, newOrder]);
      newOrder.estimatedWaitMins = isExpress
        ? Math.max(1, Math.min(3, maxPrepMins))
        : Math.max(maxPrepMins, crowd.estimatedWaitMins);

      orders.unshift(newOrder);
      notify();
      return structuredClone(newOrder);
    },

    updateOrderStatus(orderId: string, status: OrderStatus) {
      const order = orders.find((o) => o.id === orderId);
      if (!order) {
        throw new ValidationRuleError("Order not found.");
      }

      if (order.status === status) {
        return structuredClone(order);
      }
      if (order.status === "picked_up" || order.status === "cancelled") {
        throw new ValidationRuleError(
          `Cannot change status of an order that is already ${order.status.replace("_", " ")}.`
        );
      }

      // Release slot reservation and restore item stock when cancelling an active order
      if (status === "cancelled") {
        const slot = slots.find((s) => s.id === order.slotId);
        if (slot && slot.reservedCount > 0) {
          slot.reservedCount -= 1;
        }
        const catalogById = new Map(menu.map((m) => [m.id, m]));
        for (const line of order.items) {
          const item = catalogById.get(line.menuItemId);
          if (item) {
            item.dailyStock += line.quantity;
            if (item.dailyStock > 0) {
              item.isAvailable = true;
            }
          }
        }
      }

      order.status = status;
      if (status === "ready" && !order.readyAt) {
        order.readyAt = new Date().toISOString();
      }
      notify();
      return structuredClone(order);
    },

    toggleMenuAvailability(
      menuItemId: string,
      patch: { isAvailable?: boolean; dailyStock?: number }
    ) {
      const item = menu.find((m) => m.id === menuItemId);
      if (!item) {
        throw new ValidationRuleError("Menu item not found.");
      }
      if (typeof patch.dailyStock === "number") {
        item.dailyStock = patch.dailyStock;
      }
      if (typeof patch.isAvailable === "boolean") {
        item.isAvailable = patch.isAvailable;
      } else if (typeof patch.dailyStock === "number") {
        item.isAvailable = patch.dailyStock > 0;
      }
      // Consistency: an item with zero stock can never be available for ordering.
      // Never fabricate stock — if dailyStock is 0, force isAvailable to false.
      if (item.dailyStock === 0) {
        item.isAvailable = false;
      }
      notify();
      return structuredClone(item);
    },

    addMenuItem(item: Omit<MenuItem, "id">) {
      const slug = item.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const created: MenuItem = {
        ...item,
        id: `item-${slug}-${Date.now().toString(36)}`,
      };
      menu.unshift(created);
      notify();
      return structuredClone(created);
    },

    updateSlot(
      slotId: string,
      patch: { maxOrders?: number; isActive?: boolean }
    ) {
      const slot = slots.find((s) => s.id === slotId);
      if (!slot) {
        throw new ValidationRuleError("Pickup slot not found.");
      }
      if (typeof patch.maxOrders === "number") {
        if (patch.maxOrders < slot.reservedCount) {
          throw new ValidationRuleError(
            `Cannot set cap ${patch.maxOrders} below current bookings ${slot.reservedCount} for ${slot.label}.`
          );
        }
        slot.maxOrders = patch.maxOrders;
      }
      if (typeof patch.isActive === "boolean") {
        slot.isActive = patch.isActive;
      }
      notify();
      return structuredClone(slot);
    },

    subscribe(listener: StoreListener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const globalForStore = globalThis as unknown as {
  __tiuCanteenStore?: CanteenStore;
};

export function getCanteenStore(): CanteenStore {
  if (!globalForStore.__tiuCanteenStore) {
    globalForStore.__tiuCanteenStore = createCanteenStore();
  }
  return globalForStore.__tiuCanteenStore;
}
