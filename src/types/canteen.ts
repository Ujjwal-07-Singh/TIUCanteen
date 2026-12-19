export type UserRole = "student" | "staff" | "admin";

export type DietaryTag = "veg" | "non_veg" | "vegan";

export type MenuSection = "food" | "beverage";

export type MenuCategory =
  | "Beverages & Mocktails"
  | "Maggi & Combos"
  | "Rolls, Frankies & Pao"
  | "Appetizers & Starters"
  | "Biryani"
  | "North Indian & Breads"
  | "Desserts";

export type OrderStatus =
  | "pending"
  | "preparing"
  | "ready"
  | "picked_up"
  | "completed"
  | "cancelled";

export type PaymentMethod = "card" | "campus_wallet" | "upi" | "counter_pay";

export type SplitBillMode = "equal" | "by_item";

export interface SplitBillMemberShare {
  id: string;
  name: string;
  studentId?: string;
  amountPaise: number;
  paymentMethod: PaymentMethod;
  cardLast4?: string;
  paid: boolean;
}

export interface SplitBillSummary {
  mode: SplitBillMode;
  shares: SplitBillMemberShare[];
}

export type CrowdLevel = "Quiet" | "Moderate" | "Busy" | "Peak Rush";

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  category: MenuCategory;
  /** Price stored as integer paise (100 paise = ₹1). */
  pricePaise: number;
  /** Optional display range or promo label (e.g. "₹70–₹100"). */
  priceLabel?: string;
  prepTimeMins: number;
  isQuickGrab: boolean;
  dietaryTag: DietaryTag;
  isAvailable: boolean;
  dailyStock: number;
  imageUrl?: string;
  popular?: boolean;
}

export interface PickupSlot {
  id: string;
  label: string;
  breakName: string;
  startTime: string;
  endTime: string;
  maxOrders: number;
  reservedCount: number;
  isActive: boolean;
}

export interface OrderItem {
  id: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPricePaise: number;
  isQuickGrab: boolean;
}

export interface Order {
  id: string;
  tokenCode: string;
  studentName: string;
  studentId: string;
  slotId: string;
  slotLabel: string;
  status: OrderStatus;
  isExpress: boolean;
  paymentMethod: PaymentMethod;
  totalPaise: number;
  estimatedWaitMins: number;
  items: OrderItem[];
  splitBill?: SplitBillSummary;
  idempotencyKey?: string;
  qrToken?: string;
  createdAt: string;
  readyAt?: string;
  pickedUpAt?: string;
}

export interface CrowdSummary {
  level: CrowdLevel;
  utilizationPercent: number;
  estimatedWaitMins: number;
  activeQueueCount: number;
  availableSlotsCount: number;
  nextRecommendedSlot: PickupSlot | null;
}

export interface BatchPrepItem {
  menuItemId: string;
  name: string;
  totalQuantity: number;
  isQuickGrab: boolean;
}

export interface SlotBatchPrep {
  slotId: string;
  slotLabel: string;
  breakName: string;
  pendingOrdersCount: number;
  items: BatchPrepItem[];
}

export interface CanteenOverview {
  menu: MenuItem[];
  slots: PickupSlot[];
  crowd: CrowdSummary;
  orders: Order[];
  updatedAt: string;
}
