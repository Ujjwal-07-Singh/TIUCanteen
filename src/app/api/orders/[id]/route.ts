import { apiError, apiOk } from "@/lib/api-response";
import { getCanteenStore, ValidationRuleError } from "@/lib/store";
import { UpdateOrderStatusSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const store = getCanteenStore();
  const order = store.getOrderById(id);
  if (!order) {
    return apiError("Order not found.", 404, "NOT_FOUND");
  }
  const { crowd } = store.getOverview();
  return apiOk({ order, crowd });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid JSON request body.", 400, "INVALID_JSON");
  }

  const parsed = UpdateOrderStatusSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Invalid status value.", 400, "VALIDATION_ERROR");
  }

  try {
    const order = getCanteenStore().updateOrderStatus(id, parsed.data.status);
    return apiOk({ order });
  } catch (err) {
    if (err instanceof ValidationRuleError) {
      const status = err.message === "Order not found." ? 404 : 400;
      const code = status === 404 ? "NOT_FOUND" : "INVALID_TRANSITION";
      return apiError(err.message, status, code);
    }
    return apiError("Failed to update order status.", 500, "INTERNAL_ERROR");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const order = getCanteenStore().updateOrderStatus(id, "cancelled");
    return apiOk({ order });
  } catch (err) {
    if (err instanceof ValidationRuleError) {
      const status = err.message === "Order not found." ? 404 : 400;
      const code = status === 404 ? "NOT_FOUND" : "INVALID_TRANSITION";
      return apiError(err.message, status, code);
    }
    return apiError("Failed to cancel order.", 500, "INTERNAL_ERROR");
  }
}
