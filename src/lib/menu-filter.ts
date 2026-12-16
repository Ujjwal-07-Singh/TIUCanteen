import type {
  DietaryTag,
  MenuCategory,
  MenuItem,
  MenuSection,
} from "@/types/canteen";

export interface MenuFilterParams {
  q?: string;
  section?: MenuSection | "ALL";
  category?: MenuCategory | "ALL" | "QUICK_GRAB";
  dietary?: DietaryTag | "ALL";
  quickGrabOnly?: boolean;
  availableOnly?: boolean;
  maxPriceRupees?: number;
  sortBy?: "popular" | "price_asc" | "fastest";
}

export const FOOD_CATEGORIES: MenuCategory[] = [
  "Maggi & Combos",
  "Rolls, Frankies & Pao",
  "Appetizers & Starters",
  "Biryani",
  "North Indian & Breads",
  "Desserts",
];

export const BEVERAGE_CATEGORIES: MenuCategory[] = ["Beverages & Mocktails"];

export const MENU_CATEGORY_ORDER: MenuCategory[] = [
  ...FOOD_CATEGORIES,
  ...BEVERAGE_CATEGORIES,
];

export function getMenuSection(category: MenuCategory): MenuSection {
  return BEVERAGE_CATEGORIES.includes(category) ? "beverage" : "food";
}

/**
 * Shared filter & sort for both GET /api/menu and client-side instant browsing.
 */
export function filterMenuItems(
  menu: MenuItem[],
  params: MenuFilterParams
): MenuItem[] {
  const query = (params.q ?? "").trim().toLowerCase();
  const maxPaise =
    typeof params.maxPriceRupees === "number" && params.maxPriceRupees > 0
      ? Math.round(params.maxPriceRupees * 100)
      : null;

  const filtered = menu.filter((item) => {
    if (params.availableOnly && (!item.isAvailable || item.dailyStock <= 0)) {
      return false;
    }
    if (
      params.section &&
      params.section !== "ALL" &&
      getMenuSection(item.category) !== params.section
    ) {
      return false;
    }
    if (params.quickGrabOnly && !item.isQuickGrab) {
      return false;
    }
    if (params.category === "QUICK_GRAB" && !item.isQuickGrab) {
      return false;
    }
    if (
      params.category &&
      params.category !== "ALL" &&
      params.category !== "QUICK_GRAB" &&
      item.category !== params.category
    ) {
      return false;
    }
    if (
      params.dietary &&
      params.dietary !== "ALL" &&
      item.dietaryTag !== params.dietary
    ) {
      return false;
    }
    if (maxPaise !== null && item.pricePaise > maxPaise) {
      return false;
    }
    if (
      query &&
      !item.name.toLowerCase().includes(query) &&
      !item.description.toLowerCase().includes(query) &&
      !item.category.toLowerCase().includes(query)
    ) {
      return false;
    }
    return true;
  });

  const sortBy = params.sortBy ?? "popular";
  return [...filtered].sort((a, b) => {
    const aAvail = a.isAvailable && a.dailyStock > 0 ? 1 : 0;
    const bAvail = b.isAvailable && b.dailyStock > 0 ? 1 : 0;
    if (aAvail !== bAvail) return bAvail - aAvail;

    if (sortBy === "price_asc") return a.pricePaise - b.pricePaise;
    if (sortBy === "fastest") return a.prepTimeMins - b.prepTimeMins;
    return (b.popular ? 1 : 0) - (a.popular ? 1 : 0);
  });
}

export function summarizeMenuCategories(menu: MenuItem[]) {
  return MENU_CATEGORY_ORDER.map((category) => {
    const items = menu.filter((m) => m.category === category);
    const availableCount = items.filter(
      (m) => m.isAvailable && m.dailyStock > 0
    ).length;
    return {
      category,
      section: getMenuSection(category),
      totalCount: items.length,
      availableCount,
    };
  });
}
