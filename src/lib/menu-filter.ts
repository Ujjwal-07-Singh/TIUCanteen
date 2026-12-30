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

export interface PriceRangePreset {
  id: string;
  label: string;
  minPriceRupees?: number;
  maxPriceRupees?: number;
}

export const PRICE_RANGE_PRESETS: PriceRangePreset[] = [
  { id: "all", label: "All Prices" },
  { id: "under_60", label: "Under ₹60", maxPriceRupees: 60 },
  {
    id: "60_150",
    label: "₹60 – ₹150",
    minPriceRupees: 60,
    maxPriceRupees: 150,
  },
  {
    id: "150_300",
    label: "₹150 – ₹300",
    minPriceRupees: 150,
    maxPriceRupees: 300,
  },
  { id: "above_300", label: "Above ₹300", minPriceRupees: 300 },
];

export type MenuSortOption = "popular" | "price_asc" | "price_desc" | "fastest";

export interface MenuFilterParams {
  q?: string;
  section?: MenuSection | "ALL";
  browseCategory?: BrowseCategoryId;
  category?: MenuCategory | "ALL" | "QUICK_GRAB";
  dietary?: DietaryTag | "ALL";
  quickGrabOnly?: boolean;
  availableOnly?: boolean;
  minPriceRupees?: number;
  maxPriceRupees?: number;
  sortBy?: MenuSortOption;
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
        (item.category === "Maggi & Combos" &&
          (/maggi/i.test(item.name) ||
            (!/fried rice|noodles|chilli|manchurian|hakka|schezwan|sandwich|pao|toast|burger|panini|\bsub\b/i.test(
              text
            ) &&
              item.id !== "item-rice-noodles-combo" &&
              item.id !== "item-tbc-budget-special"))) ||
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

const KEYWORD_RULES: Array<{ pattern: RegExp; keywords: string }> = [
  { pattern: /tea|chai/i, keywords: "chai tea hot drink beverage garam" },
  { pattern: /coffee/i, keywords: "coffee brew espresso drink beverage" },
  { pattern: /soft drink|250 ml/i, keywords: "soda cola pepsi coke cold drink bottle beverage" },
  { pattern: /lassi|chaas/i, keywords: "curd yogurt buttermilk cold drink beverage" },
  { pattern: /mocktail|deep blue/i, keywords: "mocktail cooler juice mint cold drink beverage" },
  { pattern: /maggi/i, keywords: "noodles instant snack evening hot" },
  { pattern: /fried rice|noodles|chilli/i, keywords: "chinese indo-chinese wok hakka gravy combo" },
  { pattern: /singara|samosa|pakode|chaat|wafers|peanuts|moongphali|papad/i, keywords: "snacks crunchy crispy street food" },
  { pattern: /roll|frankie|rumali|kathi/i, keywords: "wrap kathi roll paratha fast food" },
  { pattern: /pao|pav|sandwich/i, keywords: "pav bun bread slider snack toast sandwich" },
  { pattern: /fish|bhetki|kabiraji/i, keywords: "seafood bengali kolkata cutlet fried fish" },
  { pattern: /biryani|pulav/i, keywords: "rice dum meal pulao hyderabadi kolkata dinner lunch" },
  { pattern: /roti|naan|paratha/i, keywords: "bread flatbread tandoor indian side" },
  { pattern: /dal|masala|kasha|bharta|murgh|jhalfrezi/i, keywords: "curry gravy main course dinner lunch" },
  { pattern: /gulab|jamun|ice cream|firni/i, keywords: "sweet dessert mithai pudding cold" },
];

/**
 * Builds a lowercase search corpus from dish name, description, category,
 * dietary metadata, and culinary synonyms so students find items by keywords.
 */
export function getItemSearchCorpus(item: MenuItem): string {
  const parts = [item.name, item.description, item.category];
  if (item.dietaryTag === "veg") {
    parts.push("veg vegetarian");
  } else if (item.dietaryTag === "vegan") {
    parts.push("veg vegetarian vegan plant based");
  } else {
    parts.push("non-veg non veg meat");
  }
  if (item.isQuickGrab) {
    parts.push("quick grab express fast instant");
  }
  const baseText = `${item.name} ${item.description} ${item.category}`;
  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(baseText)) {
      parts.push(rule.keywords);
    }
  }
  return parts.join(" ").toLowerCase();
}

/**
 * Shared filter & sort for both GET /api/menu and client-side instant browsing.
 */
export function filterMenuItems(
  menu: MenuItem[],
  params: MenuFilterParams
): MenuItem[] {
  const tokens = (params.q ?? "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const minPaise =
    typeof params.minPriceRupees === "number" &&
    Number.isFinite(params.minPriceRupees) &&
    params.minPriceRupees > 0
      ? Math.round(params.minPriceRupees * 100)
      : null;

  const maxPaise =
    typeof params.maxPriceRupees === "number" &&
    Number.isFinite(params.maxPriceRupees)
      ? Math.max(0, Math.round(params.maxPriceRupees * 100))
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
    if (params.dietary && params.dietary !== "ALL") {
      if (params.dietary === "veg") {
        if (item.dietaryTag !== "veg" && item.dietaryTag !== "vegan") {
          return false;
        }
      } else if (item.dietaryTag !== params.dietary) {
        return false;
      }
    }
    if (minPaise !== null && item.pricePaise < minPaise) {
      return false;
    }
    if (maxPaise !== null && item.pricePaise > maxPaise) {
      return false;
    }
    if (tokens.length > 0) {
      const corpus = getItemSearchCorpus(item);
      if (!tokens.every((token) => corpus.includes(token))) {
        return false;
      }
    }
    return true;
  });

  const sortBy = params.sortBy ?? "popular";
  return [...filtered].sort((a, b) => {
    const aAvail = a.isAvailable && a.dailyStock > 0 ? 1 : 0;
    const bAvail = b.isAvailable && b.dailyStock > 0 ? 1 : 0;
    if (aAvail !== bAvail) return bAvail - aAvail;

    if (sortBy === "price_asc") return a.pricePaise - b.pricePaise;
    if (sortBy === "price_desc") return b.pricePaise - a.pricePaise;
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
