import type { MenuItem } from "@/types/canteen";

/** Items at or below this positive stock count display a "Limited Stock" warning. */
export const LIMITED_STOCK_THRESHOLD = 5;

export type AvailabilityStatus = "available" | "limited_stock" | "sold_out";

export interface ItemAvailability {
  status: AvailabilityStatus;
  label: "Available" | "Limited Stock" | "Sold Out";
  canOrder: boolean;
  isLimited: boolean;
  remainingStock: number;
}

/**
 * Single source of truth for item availability across menu, cart, kitchen, and admin views.
 */
export function getItemAvailability(
  item: Pick<MenuItem, "isAvailable" | "dailyStock">
): ItemAvailability {
  const remainingStock = Math.max(0, item.dailyStock);
  if (!item.isAvailable || remainingStock <= 0) {
    return {
      status: "sold_out",
      label: "Sold Out",
      canOrder: false,
      isLimited: false,
      remainingStock: 0,
    };
  }

  if (remainingStock <= LIMITED_STOCK_THRESHOLD) {
    return {
      status: "limited_stock",
      label: "Limited Stock",
      canOrder: true,
      isLimited: true,
      remainingStock,
    };
  }

  return {
    status: "available",
    label: "Available",
    canOrder: true,
    isLimited: false,
    remainingStock,
  };
}

export interface CartAvailabilityIssue<
  TEntry extends { menuItemId: string; quantity: number },
> {
  entry: TEntry;
  liveItem: MenuItem | undefined;
  reason: "sold_out" | "over_stock";
  availableStock: number;
}

/**
 * Finds cart entries that are sold out, removed, or exceed remaining live stock.
 */
export function findCartAvailabilityIssues<
  TEntry extends { menuItemId: string; quantity: number },
>(
  cart: TEntry[],
  menuById: ReadonlyMap<string, MenuItem>
): CartAvailabilityIssue<TEntry>[] {
  return cart.flatMap<CartAvailabilityIssue<TEntry>>((entry) => {
    const liveItem = menuById.get(entry.menuItemId);
    const availability = liveItem ? getItemAvailability(liveItem) : null;

    if (!availability || !availability.canOrder) {
      return [
        {
          entry,
          liveItem,
          reason: "sold_out" as const,
          availableStock: 0,
        },
      ];
    }

    if (entry.quantity > availability.remainingStock) {
      return [
        {
          entry,
          liveItem,
          reason: "over_stock" as const,
          availableStock: availability.remainingStock,
        },
      ];
    }

    return [];
  });
}
