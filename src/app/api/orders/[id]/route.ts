import { NextResponse } from "next/server";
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
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }
  const { crowd } = store.getOverview();
  return NextResponse.json(
    { order, crowd },
    { headers: { "Cache-Control": "no-store" } }
  );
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
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = UpdateOrderStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid status value." },
      { status: 400 }
    );
  }

  try {
    const order = getCanteenStore().updateOrderStatus(id, parsed.data.status);
    return NextResponse.json({ order });
  } catch (err) {
    if (err instanceof ValidationRuleError) {
      const status = err.message === "Order not found." ? 404 : 400;
      return NextResponse.json({ error: err.message }, { status });
    }
    return NextResponse.json(
      { error: "Failed to update order status." },
      { status: 500 }
    );
  }
}
