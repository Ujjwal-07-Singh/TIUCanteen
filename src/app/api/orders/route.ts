import { apiError, apiOk } from "@/lib/api-response";
import { isOrderCollected } from "@/lib/pickup-qr";
import {
  getCanteenStore,
  SlotFullError,
  ValidationRuleError,
} from "@/lib/store";
import { CreateOrderSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get("status");
  const slotIdFilter = searchParams.get("slotId");
  const studentIdFilter = searchParams.get("studentId")?.trim().toUpperCase();

  const { orders, slots, crowd } = getCanteenStore().getOverview();

  const filtered = orders.filter((order) => {
    if (statusFilter === "active") {
      if (isOrderCollected(order.status) || order.status === "cancelled") {
        return false;
      }
    } else if (
      statusFilter === "completed" ||
      statusFilter === "picked_up"
    ) {
      if (!isOrderCollected(order.status)) {
        return false;
      }
    } else if (statusFilter && order.status !== statusFilter) {
      return false;
    }

    if (slotIdFilter && order.slotId !== slotIdFilter) {
      return false;
    }
    if (studentIdFilter && order.studentId.toUpperCase() !== studentIdFilter) {
      return false;
    }
    return true;
  });

  return apiOk({
    orders: filtered,
    total: filtered.length,
    slots,
    crowd,
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid JSON request body.", 400, "INVALID_JSON");
  }

  const parsed = CreateOrderSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      parsed.error.issues[0]?.message ?? "Invalid order payload.",
      400,
      "VALIDATION_ERROR",
      { issues: parsed.error.issues }
    );
  }

  try {
    const store = getCanteenStore();
    const order = store.createOrder(parsed.data);
    const overview = store.getOverview();
    const slot = overview.slots.find((s) => s.id === order.slotId) ?? null;

    return apiOk(
      {
        order,
        slot,
        crowd: overview.crowd,
      },
      201
    );
  } catch (err) {
    if (err instanceof SlotFullError) {
      return apiError(err.message, 409, "SLOT_FULL", {
        nextSlot: err.nextSlot,
      });
    }
    if (err instanceof ValidationRuleError) {
      return apiError(err.message, 400, "ORDER_REJECTED");
    }
    return apiError(
      "Unable to complete pre-order. Please try again.",
      500,
      "INTERNAL_ERROR"
    );
  }
}
