import { apiError, apiOk } from "@/lib/api-response";
import {
  BROWSE_CATEGORIES,
  filterMenuItems,
  summarizeBrowseCategories,
  summarizeMenuCategories,
  type BrowseCategoryId,
} from "@/lib/menu-filter";
import { getCanteenStore } from "@/lib/store";
import { CreateMenuItemSchema } from "@/lib/validation";
import type { DietaryTag, MenuCategory, MenuSection } from "@/types/canteen";

export const dynamic = "force-dynamic";

const VALID_BROWSE_IDS = new Set<string>(BROWSE_CATEGORIES.map((c) => c.id));

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const { menu } = getCanteenStore().getOverview();

  const sectionParam = searchParams.get("section");
  const browseParam = searchParams.get("browseCategory");
  const categoryParam = searchParams.get("category");
  const dietaryParam = searchParams.get("dietary");
  const minPriceRaw = searchParams.get("minPrice");
  const maxPriceRaw = searchParams.get("maxPrice");
  const sortParam = searchParams.get("sort");

  const items = filterMenuItems(menu, {
    q: searchParams.get("q") ?? undefined,
    section:
      sectionParam === "food" || sectionParam === "beverage"
        ? (sectionParam as MenuSection)
        : "ALL",
    browseCategory:
      browseParam && VALID_BROWSE_IDS.has(browseParam)
        ? (browseParam as BrowseCategoryId)
        : "ALL",
    category: (categoryParam as MenuCategory | "ALL" | "QUICK_GRAB") ?? "ALL",
    dietary: (dietaryParam as DietaryTag | "ALL") ?? "ALL",
    quickGrabOnly: searchParams.get("quickGrab") === "true",
    availableOnly: searchParams.get("available") === "true",
    minPriceRupees: minPriceRaw?.trim() ? Number(minPriceRaw) : undefined,
    maxPriceRupees: maxPriceRaw?.trim() ? Number(maxPriceRaw) : undefined,
    sortBy:
      sortParam === "price_asc" ||
      sortParam === "price_desc" ||
      sortParam === "fastest"
        ? sortParam
        : "popular",
  });

  return apiOk({
    items,
    menu: items,
    total: items.length,
    categories: summarizeMenuCategories(menu),
    browseCategories: summarizeBrowseCategories(menu),
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid JSON request body.", 400, "INVALID_JSON");
  }

  const parsed = CreateMenuItemSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      parsed.error.issues[0]?.message ?? "Invalid menu item.",
      400,
      "VALIDATION_ERROR",
      { issues: parsed.error.issues }
    );
  }

  const { priceRupees, imageUrl, ...rest } = parsed.data;
  const fallbackByCategory: Record<string, string> = {
    "Beverages & Mocktails": "/images/menu/ready-coffee.jpg",
    "Maggi & Combos": "/images/menu/plain-maggi.jpg",
    "Rolls, Frankies & Pao": "/images/menu/chicken-roll.jpg",
    "Appetizers & Starters": "/images/menu/chilli-chicken-dry.jpg",
    Biryani: "/images/menu/chicken-biryani.jpg",
    "North Indian & Breads": "/images/menu/dal-makhani.jpg",
    Desserts: "/images/menu/gulab-jamun.jpg",
  };
  const item = getCanteenStore().addMenuItem({
    ...rest,
    imageUrl: imageUrl || fallbackByCategory[rest.category],
    pricePaise: Math.round(priceRupees * 100),
    isAvailable: true,
  });

  return apiOk({ item }, 201);
}
