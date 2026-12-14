import { NextResponse } from "next/server";
import { getCanteenStore } from "@/lib/store";
import { CreateMenuItemSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const { menu } = getCanteenStore().getOverview();
  return NextResponse.json({ menu }, { headers: { "Cache-Control": "no-store" } });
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

  const parsed = CreateMenuItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid menu item." },
      { status: 400 }
    );
  }

  const { priceRupees, ...rest } = parsed.data;
  const item = getCanteenStore().addMenuItem({
    ...rest,
    pricePaise: Math.round(priceRupees * 100),
    isAvailable: true,
  });

  return NextResponse.json({ item }, { status: 201 });
}
