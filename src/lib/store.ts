import { computeCrowdStatus, findNextAvailableSlot } from "@/lib/crowd";
import { formatSlotLabel } from "@/lib/slots";
import {
  isOrderCollected,
  signPickupQrToken,
  verifyPickupQrSignature,
} from "@/lib/pickup-qr";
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

export type QrPickupErrorCode =
  | "INVALID_QR"
  | "ORDER_NOT_FOUND"
  | "ORDER_NOT_READY"
  | "ALREADY_COLLECTED"
  | "ORDER_CANCELLED";

export class QrVerificationError extends Error {
  code: QrPickupErrorCode;
  httpStatus: number;
  order?: Order;

  constructor(
    code: QrPickupErrorCode,
    message: string,
    httpStatus: number,
    order?: Order
  ) {
    super(message);
    this.name = "QrVerificationError";
    this.code = code;
    this.httpStatus = httpStatus;
    this.order = order ? structuredClone(order) : undefined;
  }
}

function redactOrderQr(order: Order): Order {
  const copy = structuredClone(order);
  delete copy.qrToken;
  return copy;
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
  verifyQrPickup: (qrToken: string) => Order;
  toggleMenuAvailability: (
    menuItemId: string,
    patch: { isAvailable?: boolean; dailyStock?: number }
  ) => MenuItem;
  addMenuItem: (item: Omit<MenuItem, "id">) => MenuItem;
  createSlot: (input: {
    breakName: string;
    startTime: string;
    endTime: string;
    maxOrders: number;
    isActive?: boolean;
  }) => PickupSlot;
  updateSlot: (
    slotId: string,
    patch: {
      breakName?: string;
      startTime?: string;
      endTime?: string;
      maxOrders?: number;
      isActive?: boolean;
    }
  ) => PickupSlot;
  subscribe: (listener: StoreListener) => () => void;
}

export function createCanteenStore(seed?: {
  menu?: MenuItem[];
  slots?: PickupSlot[];
  orders?: Order[];
}): CanteenStore {
  const menu: MenuItem[] = structuredClone(seed?.menu ?? INITIAL_MENU);
  const slots: PickupSlot[] = structuredClone(seed?.slots ?? INITIAL_SLOTS).sort(
    (a, b) =>
      a.startTime.localeCompare(b.startTime) ||
      a.endTime.localeCompare(b.endTime)
  );
  const orders: Order[] = structuredClone(
    seed?.orders ?? createInitialOrders()
  ).map((o) => (o.qrToken ? o : { ...o, qrToken: signPickupQrToken(o.id) }));
  const listeners = new Set<StoreListener>();
  let tokenCounter = orders.reduce((max, o) => {
    const num = Number(o.tokenCode.split("-")[1]);
    return Number.isFinite(num) ? Math.max(max, num) : max;
  }, 105);
  let menuItemSeq = 0;
  let slotSeq = 0;

  function buildOverview(): CanteenOverview {
    return {
      menu: structuredClone(menu),
      slots: structuredClone(slots),
      crowd: computeCrowdStatus(slots, orders),
      orders: orders.map(redactOrderQr),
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
      const trimmedName = input.studentName.trim();
      const trimmedStudentId = input.studentId.trim().toUpperCase();
      if (trimmedName.length < 2) {
        throw new ValidationRuleError("Student name must be at least 2 characters.");
      }
      if (trimmedStudentId.length < 3) {
        throw new ValidationRuleError("Student ID must be at least 3 characters.");
      }
      if (input.splitBill) {
        if (
          input.splitBill.members.length < 2 ||
          input.splitBill.members.length > 12
        ) {
          throw new ValidationRuleError(
            "Group split orders require between 2 and 12 members."
          );
        }
        if (
          new Set(input.splitBill.members.map((m) => m.id)).size !==
          input.splitBill.members.length
        ) {
          throw new ValidationRuleError(
            "Duplicate split bill member IDs are not allowed."
          );
        }
      }

      // Idempotency guard against double-tap submissions on campus Wi-Fi,
      // scoped to the requesting student and active (non-cancelled) orders
      const normalizedIdempotencyKey = input.idempotencyKey?.trim() || undefined;
      if (normalizedIdempotencyKey) {
        const existing = orders.find(
          (o) =>
            o.idempotencyKey === normalizedIdempotencyKey &&
            o.studentId.toUpperCase() === trimmedStudentId &&
            o.status !== "cancelled"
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
      if (input.items.length === 0) {
        throw new ValidationRuleError("Order must include at least one item.");
      }
      const mergedQuantities = new Map<string, number>();
      for (const line of input.items) {
        if (!Number.isInteger(line.quantity) || line.quantity < 1) {
          throw new ValidationRuleError(
            "Item quantity must be a whole number of at least 1."
          );
        }
        mergedQuantities.set(
          line.menuItemId,
          (mergedQuantities.get(line.menuItemId) ?? 0) + line.quantity
        );
      }
      const normalizedItems = Array.from(mergedQuantities.entries()).map(
        ([menuItemId, quantity]) => {
          if (quantity > 20) {
            throw new ValidationRuleError(
              "Maximum 20 units per menu item allowed in one order."
            );
          }
          return { menuItemId, quantity };
        }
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
            studentId: m.studentId?.trim()
              ? m.studentId.trim().toUpperCase()
              : undefined,
            amountPaise: sharesByMember.get(m.id) ?? 0,
            paymentMethod: m.paymentMethod,
            cardLast4: m.cardLast4,
            paid: m.paid,
          })),
        };
      }

      // Build the order first so the crowd calculation includes it,
      // giving the customer an accurate estimated wait time.
      const orderId = `ord-${Date.now()}-${tokenCounter}`;
      const newOrder: Order = {
        id: orderId,
        tokenCode,
        studentName: input.studentName.trim(),
        studentId: input.studentId.trim().toUpperCase(),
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
        idempotencyKey: normalizedIdempotencyKey,
        qrToken: signPickupQrToken(orderId),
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
        return redactOrderQr(order);
      }
      if (isOrderCollected(order.status) || order.status === "cancelled") {
        throw new ValidationRuleError(
          `Cannot change status of an order that is already ${
            isOrderCollected(order.status) ? "completed" : "cancelled"
          }.`
        );
      }

      const statusRank: Record<string, number> = {
        pending: 0,
        preparing: 1,
        ready: 2,
        picked_up: 3,
        completed: 3,
      };
      if (
        status !== "cancelled" &&
        (statusRank[status] ?? 0) < (statusRank[order.status] ?? 0)
      ) {
        throw new ValidationRuleError(
          `Cannot move order #${order.tokenCode} backward from ${order.status} to ${status}.`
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
            item.dailyStock = Math.min(500, item.dailyStock + line.quantity);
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
      if (isOrderCollected(status) && !order.pickedUpAt) {
        order.pickedUpAt = new Date().toISOString();
      }
      notify();
      return redactOrderQr(order);
    },

    verifyQrPickup(qrToken: string) {
      const parsed = verifyPickupQrSignature(qrToken);
      if (!parsed.valid || !parsed.orderId) {
        throw new QrVerificationError(
          "INVALID_QR",
          "Invalid or forged pickup QR code.",
          400
        );
      }

      const order = orders.find((o) => o.id === parsed.orderId);
      if (!order || !order.qrToken || order.qrToken !== qrToken.trim()) {
        throw new QrVerificationError(
          "ORDER_NOT_FOUND",
          "QR code does not match any valid canteen order.",
          404
        );
      }

      if (order.status === "cancelled") {
        throw new QrVerificationError(
          "ORDER_CANCELLED",
          `Order #${order.tokenCode} was cancelled and cannot be collected.`,
          409,
          redactOrderQr(order)
        );
      }

      if (isOrderCollected(order.status)) {
        throw new QrVerificationError(
          "ALREADY_COLLECTED",
          `Order #${order.tokenCode} has already been collected.`,
          409,
          redactOrderQr(order)
        );
      }

      if (order.status !== "ready") {
        throw new QrVerificationError(
          "ORDER_NOT_READY",
          `Order #${order.tokenCode} is currently ${order.status}. Mark it Ready before allowing pickup.`,
          409,
          redactOrderQr(order)
        );
      }

      order.status = "completed";
      order.pickedUpAt = new Date().toISOString();
      notify();
      return redactOrderQr(order);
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
        if (
          !Number.isInteger(patch.dailyStock) ||
          patch.dailyStock < 0 ||
          patch.dailyStock > 500
        ) {
          throw new ValidationRuleError(
            "Daily stock must be a whole number between 0 and 500."
          );
        }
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
      if (!Number.isFinite(item.pricePaise) || item.pricePaise <= 0) {
        throw new ValidationRuleError("Item price must be greater than zero.");
      }
      if (
        !Number.isInteger(item.prepTimeMins) ||
        item.prepTimeMins < 1 ||
        item.prepTimeMins > 45
      ) {
        throw new ValidationRuleError(
          "Prep time must be a whole number between 1 and 45 minutes."
        );
      }
      if (
        !Number.isInteger(item.dailyStock) ||
        item.dailyStock < 0 ||
        item.dailyStock > 500
      ) {
        throw new ValidationRuleError(
          "Daily stock must be a whole number between 0 and 500."
        );
      }
      const slug =
        item.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "item";
      menuItemSeq += 1;
      const created: MenuItem = {
        ...item,
        name: item.name.trim(),
        description: item.description.trim(),
        isAvailable: item.dailyStock > 0 && item.isAvailable,
        id: `item-${slug}-${Date.now().toString(36)}-${menuItemSeq}`,
      };
      menu.unshift(created);
      notify();
      return structuredClone(created);
    },

    createSlot(input: {
      breakName: string;
      startTime: string;
      endTime: string;
      maxOrders: number;
      isActive?: boolean;
    }) {
      if (input.endTime <= input.startTime) {
        throw new ValidationRuleError("End time must be after start time.");
      }
      if (
        !Number.isInteger(input.maxOrders) ||
        input.maxOrders < 1 ||
        input.maxOrders > 200
      ) {
        throw new ValidationRuleError(
          "Max orders must be a whole number between 1 and 200."
        );
      }
      if (
        slots.some(
          (s) => s.startTime === input.startTime && s.endTime === input.endTime
        )
      ) {
        throw new ValidationRuleError(
          `A pickup slot already exists for ${formatSlotLabel(input.startTime, input.endTime)}.`
        );
      }
      slotSeq += 1;
      const created: PickupSlot = {
        id: `slot-${input.startTime.replace(":", "")}-${Date.now().toString(36)}-${slotSeq}`,
        label: formatSlotLabel(input.startTime, input.endTime),
        breakName: input.breakName,
        startTime: input.startTime,
        endTime: input.endTime,
        maxOrders: input.maxOrders,
        reservedCount: 0,
        isActive: input.isActive ?? true,
      };
      slots.push(created);
      slots.sort(
        (a, b) =>
          a.startTime.localeCompare(b.startTime) ||
          a.endTime.localeCompare(b.endTime)
      );
      notify();
      return structuredClone(created);
    },

    updateSlot(
      slotId: string,
      patch: {
        breakName?: string;
        startTime?: string;
        endTime?: string;
        maxOrders?: number;
        isActive?: boolean;
      }
    ) {
      const slot = slots.find((s) => s.id === slotId);
      if (!slot) {
        throw new ValidationRuleError("Pickup slot not found.");
      }
      const nextStart = patch.startTime ?? slot.startTime;
      const nextEnd = patch.endTime ?? slot.endTime;
      if (nextEnd <= nextStart) {
        throw new ValidationRuleError("End time must be after start time.");
      }
      if (
        slots.some(
          (s) =>
            s.id !== slotId &&
            s.startTime === nextStart &&
            s.endTime === nextEnd
        )
      ) {
        throw new ValidationRuleError(
          `A pickup slot already exists for ${formatSlotLabel(nextStart, nextEnd)}.`
        );
      }
      if (typeof patch.maxOrders === "number") {
        if (
          !Number.isInteger(patch.maxOrders) ||
          patch.maxOrders < 1 ||
          patch.maxOrders > 200
        ) {
          throw new ValidationRuleError(
            "Max orders must be a whole number between 1 and 200."
          );
        }
        if (patch.maxOrders < slot.reservedCount) {
          throw new ValidationRuleError(
            `Cannot set cap ${patch.maxOrders} below current bookings ${slot.reservedCount} for ${slot.label}.`
          );
        }
        slot.maxOrders = patch.maxOrders;
      }
      if (typeof patch.breakName === "string") {
        slot.breakName = patch.breakName;
      }
      slot.startTime = nextStart;
      slot.endTime = nextEnd;
      slot.label = formatSlotLabel(nextStart, nextEnd);
      if (typeof patch.isActive === "boolean") {
        slot.isActive = patch.isActive;
      }

      // Keep active order slot labels aligned if admin edits a break window timing
      for (const order of orders) {
        if (
          order.slotId === slot.id &&
          !isOrderCollected(order.status) &&
          order.status !== "cancelled"
        ) {
          order.slotLabel = slot.label;
        }
      }

      slots.sort(
        (a, b) =>
          a.startTime.localeCompare(b.startTime) ||
          a.endTime.localeCompare(b.endTime)
      );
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
