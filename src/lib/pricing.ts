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

/**
 * Split integer totalPaise evenly across members so sum(shares) === totalPaise.
 */
export function distributeEqualSplitPaise(
  totalPaise: number,
  memberCount: number
): number[] {
  if (memberCount <= 0) return [];
  const safeTotal = Math.max(0, Math.round(totalPaise));
  const base = Math.floor(safeTotal / memberCount);
  const remainder = safeTotal % memberCount;
  return Array.from({ length: memberCount }, (_, idx) =>
    idx < remainder ? base + 1 : base
  );
}

/**
 * Compute authoritative per-member totals for either equal split or item-assigned split.
 * Any unassigned items are split equally across all members.
 */
export function computeAuthoritativeSplitShares(params: {
  mode: "equal" | "by_item";
  members: Array<{ id: string; name: string }>;
  lines: PricedLineItem[];
  assignments: Record<string, string | undefined>;
  totalPaise: number;
}): Map<string, number> {
  const result = new Map<string, number>();
  if (params.members.length === 0) return result;

  if (params.mode === "equal") {
    const shares = distributeEqualSplitPaise(
      params.totalPaise,
      params.members.length
    );
    params.members.forEach((m, idx) => result.set(m.id, shares[idx] ?? 0));
    return result;
  }

  for (const m of params.members) {
    result.set(m.id, 0);
  }

  let sharedPoolPaise = 0;
  for (const line of params.lines) {
    const assignedMemberId = params.assignments[line.menuItem.id];
    if (assignedMemberId && result.has(assignedMemberId)) {
      result.set(
        assignedMemberId,
        (result.get(assignedMemberId) ?? 0) + line.lineTotalPaise
      );
    } else {
      sharedPoolPaise += line.lineTotalPaise;
    }
  }

  if (sharedPoolPaise > 0) {
    const sharedParts = distributeEqualSplitPaise(
      sharedPoolPaise,
      params.members.length
    );
    params.members.forEach((m, idx) => {
      result.set(m.id, (result.get(m.id) ?? 0) + (sharedParts[idx] ?? 0));
    });
  }

  return result;
}
