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

  const { priceRupees, imageUrl, ...rest } = parsed.data;
  const fallbackByCategory: Record<string, string> = {
    "Beverages & Mocktails": "/images/menu/cold-coffee.jpg",
    "Maggi & Combos": "/images/menu/egg-maggi.jpg",
    "Rolls, Frankies & Pao": "/images/menu/chicken-roll.jpg",
    "Appetizers & Starters": "/images/menu/samosa-duo.jpg",
    Biryani: "/images/menu/chicken-biryani.jpg",
    "North Indian & Breads": "/images/menu/veg-thali.jpg",
    Desserts: "/images/menu/oreo-shake.jpg",
  };
  const item = getCanteenStore().addMenuItem({
    ...rest,
    imageUrl: imageUrl || fallbackByCategory[rest.category],
    pricePaise: Math.round(priceRupees * 100),
    isAvailable: true,
  });

  return NextResponse.json({ item }, { status: 201 });
}
