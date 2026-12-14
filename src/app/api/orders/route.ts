import { NextResponse } from "next/server";
import {
  getCanteenStore,
  SlotFullError,
  ValidationRuleError,
} from "@/lib/store";
import { CreateOrderSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const { orders, slots, crowd } = getCanteenStore().getOverview();
  return NextResponse.json(
    { orders, slots, crowd },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = CreateOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid order payload.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const order = getCanteenStore().createOrder(parsed.data);
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    if (err instanceof SlotFullError) {
      return NextResponse.json(
        {
          error: err.message,
          code: "SLOT_FULL",
          nextSlot: err.nextSlot,
        },
        { status: 409 }
      );
    }
    if (err instanceof ValidationRuleError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Unable to complete pre-order. Please try again." },
      { status: 500 }
    );
  }
}
