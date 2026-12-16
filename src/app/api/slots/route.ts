import { apiOk } from "@/lib/api-response";
import { findNextAvailableSlot } from "@/lib/crowd";
import { getCanteenStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const onlyOpen = searchParams.get("onlyOpen") === "true";

  const { slots, crowd } = getCanteenStore().getOverview();
  const filteredSlots = onlyOpen
    ? slots.filter((s) => s.isActive && s.reservedCount < s.maxOrders)
    : slots;

  return apiOk({
    slots: filteredSlots,
    crowd,
    recommendedSlot: findNextAvailableSlot(slots),
  });
}
