import type { MenuItem } from "@/types/canteen";

/**
 * Format integer paise into Indian Rupee display string (e.g. 4500 -> "₹45", 4550 -> "₹45.50").
 */
export function formatPricePaise(paise: number): string {
  if (paise < 0) {
    throw new Error(`Price cannot be negative: ${paise}`);
  }
  const safePaise = Math.round(paise);
  const rupees = Math.floor(safePaise / 100);
  const rem = safePaise % 100;
  if (rem === 0) {
    return `₹${rupees}`;
  }
  return `₹${rupees}.${rem.toString().padStart(2, "0")}`;
}

export interface PricedLineItem {
  menuItem: MenuItem;
  quantity: number;
  lineTotalPaise: number;
}

/**
 * Compute authoritative order total in integer paise using server-side menu catalog prices.
 */
export function calculateServerOrderTotals(
  requestedItems: Array<{ menuItemId: string; quantity: number }>,
  catalogById: ReadonlyMap<string, MenuItem>
): {
  lines: PricedLineItem[];
  totalPaise: number;
  isExpress: boolean;
  maxPrepMins: number;
} {
  let totalPaise = 0;
  let isExpress = requestedItems.length > 0;
  let maxPrepMins = 1;
  const lines: PricedLineItem[] = [];

  for (const req of requestedItems) {
    const item = catalogById.get(req.menuItemId);
    if (!item) {
      throw new Error(`Menu item not found: ${req.menuItemId}`);
    }
    const lineTotalPaise = item.pricePaise * req.quantity;
    totalPaise += lineTotalPaise;
    if (!item.isQuickGrab) {
      isExpress = false;
    }
    if (item.prepTimeMins > maxPrepMins) {
      maxPrepMins = item.prepTimeMins;
    }
    lines.push({
      menuItem: item,
      quantity: req.quantity,
      lineTotalPaise,
    });
  }

  return {
    lines,
    totalPaise,
    isExpress,
    maxPrepMins,
  };
}
