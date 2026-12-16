import type {
  DietaryTag,
  MenuCategory,
  MenuItem,
  MenuSection,
} from "@/types/canteen";

export type BrowseCategoryId =
  | "ALL"
  | "fast_food"
  | "chinese"
  | "snacks"
  | "sandwiches"
  | "beverages"
  | "meals"
  | "desserts";

export interface BrowseCategoryMeta {
  id: BrowseCategoryId;
  label: string;
  subtitle: string;
  imageUrl: string;
}

export const BROWSE_CATEGORIES: BrowseCategoryMeta[] = [
  {
    id: "ALL",
    label: "All Items",
    subtitle: "Full campus menu",
    imageUrl: "/images/menu/veg-thali.jpg",
  },
  {
    id: "fast_food",
    label: "Fast Food",
    subtitle: "Rolls, Frankies & Maggi",
    imageUrl: "/images/menu/chicken-roll.jpg",
  },
  {
    id: "chinese",
    label: "Chinese",
    subtitle: "Noodles, Rice & Chilli",
    imageUrl: "/images/menu/fried-rice-chilli-chicken.jpg",
  },
  {
    id: "snacks",
    label: "Snacks",
    subtitle: "Samosa, Chaat & Pakode",
    imageUrl: "/images/menu/samosa-duo.jpg",
  },
  {
    id: "sandwiches",
    label: "Sandwiches",
    subtitle: "Sandwiches & Stuffed Pao",
    imageUrl: "/images/menu/paneer-sandwich.jpg",
  },
  {
    id: "beverages",
    label: "Beverages",
    subtitle: "Tea, Coffee & Mocktails",
    imageUrl: "/images/menu/cold-coffee.jpg",
  },
  {
    id: "meals",
    label: "Meals",
    subtitle: "Biryani, Curries & Breads",
    imageUrl: "/images/menu/chicken-biryani.jpg",
  },
  {
    id: "desserts",
    label: "Desserts",
    subtitle: "Gulab Jamun, Ice Cream & Firni",
    imageUrl: "/images/menu/gulab-jamun.jpg",
  },
];

export interface MenuFilterParams {
  q?: string;
  section?: MenuSection | "ALL";
  browseCategory?: BrowseCategoryId;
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
 * Map existing food database records into the 7 user-friendly browse categories
 * without duplicating records or altering the database schema.
 */
export function matchesBrowseCategory(
  item: MenuItem,
  browseCategory: BrowseCategoryId
): boolean {
  if (browseCategory === "ALL") return true;

  const text = `${item.name} ${item.description}`;

  switch (browseCategory) {
    case "beverages":
      return item.category === "Beverages & Mocktails";
    case "desserts":
      return item.category === "Desserts";
    case "chinese":
      return /fried rice|noodles|chilli|manchurian|hakka|schezwan/i.test(text);
    case "sandwiches":
      return /sandwich|pao|toast|burger|panini|\bsub\b/i.test(text);
    case "meals":
      return (
        item.category === "Biryani" ||
        (item.category === "North Indian & Breads" &&
          item.id !== "item-masala-papad") ||
        item.id === "item-rice-noodles-combo"
      );
    case "fast_food":
      return (
        (item.category === "Rolls, Frankies & Pao" && !/pao/i.test(item.name)) ||
        (item.category === "Maggi & Combos" && /maggi/i.test(item.name)) ||
        item.id === "item-kadak-fried-chicken" ||
        item.id === "item-kolkata-cabin-fish-finger" ||
        item.id === "item-fish-fry-kolkata-style"
      );
    case "snacks":
      return (
        item.id === "item-tbc-budget-special" ||
        item.id === "item-masala-papad" ||
        (item.category === "Appetizers & Starters" &&
          !/chilli/i.test(item.name) &&
          item.id !== "item-kadak-fried-chicken" &&
          item.id !== "item-kolkata-cabin-fish-finger" &&
          item.id !== "item-fish-fry-kolkata-style")
      );
    default:
      return true;
  }
}

export function summarizeBrowseCategories(menu: MenuItem[]) {
  return BROWSE_CATEGORIES.map((meta) => ({
    ...meta,
    count: menu.filter((item) => matchesBrowseCategory(item, meta.id)).length,
  }));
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
    if (
      params.browseCategory &&
      !matchesBrowseCategory(item, params.browseCategory)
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
