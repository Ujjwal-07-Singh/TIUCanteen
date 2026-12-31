import type {
  BatchPrepItem,
  CrowdLevel,
  CrowdSummary,
  Order,
  PickupSlot,
  SlotBatchPrep,
} from "@/types/canteen";

/**
 * Return the first active pickup slot that still has remaining capacity.
 */
export function findNextAvailableSlot(slots: PickupSlot[]): PickupSlot | null {
  return (
    slots.find((slot) => slot.isActive && slot.reservedCount < slot.maxOrders) ??
    null
  );
}

/**
 * Estimate live canteen congestion and wait time from slot utilization and active queue depth.
 */
export function computeCrowdStatus(
  slots: PickupSlot[],
  orders: Order[]
): CrowdSummary {
  const activeSlots = slots.filter((s) => s.isActive);
  const activeSlotIds = new Set(activeSlots.map((s) => s.id));
  const totalCapacity = activeSlots.reduce((sum, s) => sum + s.maxOrders, 0);
  const totalReserved = activeSlots.reduce(
    (sum, s) => sum + Math.min(s.reservedCount, s.maxOrders),
    0
  );

  const activeQueue = orders.filter(
    (o) =>
      (o.status === "pending" || o.status === "preparing") &&
      activeSlotIds.has(o.slotId)
  );
  const activeQueueCount = activeQueue.length;

  const slotUtilization =
    totalCapacity > 0 ? Math.round((totalReserved / totalCapacity) * 100) : 0;

  // Blend slot utilization with active kitchen queue pressure for live congestion score
  const queuePressure = Math.min(100, activeQueueCount * 8);
  const utilizationPercent = Math.min(
    100,
    Math.round(slotUtilization * 0.65 + queuePressure * 0.35)
  );

  let level: CrowdLevel = "Quiet";
  if (utilizationPercent >= 78 || activeQueueCount >= 12) {
    level = "Peak Rush";
  } else if (utilizationPercent >= 52 || activeQueueCount >= 7) {
    level = "Busy";
  } else if (utilizationPercent >= 25 || activeQueueCount >= 3) {
    level = "Moderate";
  }

  const estimatedWaitMins = Math.max(
    2,
    Math.min(25, 2 + Math.ceil(activeQueueCount * 1.4))
  );

  const availableSlotsCount = activeSlots.filter(
    (s) => s.reservedCount < s.maxOrders
  ).length;

  return {
    level,
    utilizationPercent,
    estimatedWaitMins,
    activeQueueCount,
    availableSlotsCount,
    nextRecommendedSlot: findNextAvailableSlot(slots),
  };
}

/**
 * Group pending & preparing orders by pickup slot and aggregate item quantities for batch cooking.
 */
export function computeBatchPrepSummary(
  slots: PickupSlot[],
  orders: Order[]
): SlotBatchPrep[] {
  const slotMap = new Map<string, PickupSlot>(slots.map((s) => [s.id, s]));
  const grouped = new Map<
    string,
    { ordersCount: number; itemsMap: Map<string, BatchPrepItem> }
  >();

  for (const order of orders) {
    if (order.status !== "pending" && order.status !== "preparing") {
      continue;
    }
    // Skip orders assigned to inactive/paused slots — they should not block batch prep.
    const slot = slotMap.get(order.slotId);
    if (!slot || !slot.isActive) {
      continue;
    }

    let entry = grouped.get(order.slotId);
    if (!entry) {
      entry = { ordersCount: 0, itemsMap: new Map() };
      grouped.set(order.slotId, entry);
    }
    entry.ordersCount += 1;

    for (const item of order.items) {
      const existing = entry.itemsMap.get(item.menuItemId);
      if (existing) {
        existing.totalQuantity += item.quantity;
      } else {
        entry.itemsMap.set(item.menuItemId, {
          menuItemId: item.menuItemId,
          name: item.name,
          totalQuantity: item.quantity,
          isQuickGrab: item.isQuickGrab,
        });
      }
    }
  }

  const result: SlotBatchPrep[] = [];
  for (const [slotId, data] of grouped.entries()) {
    const slot = slotMap.get(slotId);
    const items = Array.from(data.itemsMap.values()).sort(
      (a, b) => b.totalQuantity - a.totalQuantity
    );
    result.push({
      slotId,
      slotLabel: slot?.label ?? slotId,
      breakName: slot?.breakName ?? "Break Slot",
      pendingOrdersCount: data.ordersCount,
      items,
    });
  }

  result.sort((a, b) => {
    const slotA = slotMap.get(a.slotId);
    const slotB = slotMap.get(b.slotId);
    const startA = slotA?.startTime ?? a.slotLabel;
    const startB = slotB?.startTime ?? b.slotLabel;
    const byStart = startA.localeCompare(startB);
    if (byStart !== 0) return byStart;
    return (slotA?.endTime ?? "").localeCompare(slotB?.endTime ?? "");
  });

  return result;
}
