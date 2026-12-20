import { apiError, apiOk } from "@/lib/api-response";
import { findNextAvailableSlot } from "@/lib/crowd";
import { getCanteenStore, ValidationRuleError } from "@/lib/store";
import { CreateSlotSchema } from "@/lib/validation";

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

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid JSON request body.", 400, "INVALID_JSON");
  }

  const parsed = CreateSlotSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      parsed.error.issues[0]?.message ?? "Invalid pickup slot payload.",
      400,
      "VALIDATION_ERROR",
      { issues: parsed.error.issues }
    );
  }

  try {
    const slot = getCanteenStore().createSlot(parsed.data);
    return apiOk({ slot }, 201);
  } catch (err) {
    if (err instanceof ValidationRuleError) {
      return apiError(err.message, 400, "INVALID_SLOT");
    }
    return apiError("Failed to create pickup slot.", 500, "INTERNAL_ERROR");
  }
}
