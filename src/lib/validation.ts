import { z } from "zod";

export const OrderItemInputSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(20),
});

export const CreateOrderSchema = z.object({
  studentName: z.string().trim().min(2, "Enter your name").max(60),
  studentId: z
    .string()
    .trim()
    .min(3, "Enter your TIU Roll / Student ID")
    .max(30),
  slotId: z.string().min(1, "Select a pickup break slot"),
  paymentMethod: z.enum(["campus_wallet", "upi", "counter_pay"]),
  items: z.array(OrderItemInputSchema).min(1, "Cart cannot be empty").max(25),
  idempotencyKey: z.string().trim().min(4).max(100).optional(),
});

export const UpdateOrderStatusSchema = z.object({
  status: z.enum(["pending", "preparing", "ready", "picked_up", "cancelled"]),
});

export const ToggleMenuAvailabilitySchema = z.object({
  isAvailable: z.boolean().optional(),
  dailyStock: z.number().int().min(0).max(500).optional(),
});

export const CreateMenuItemSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().min(4).max(160),
  category: z.enum([
    "Beverages & Mocktails",
    "Maggi & Combos",
    "Rolls, Frankies & Pao",
    "Appetizers & Starters",
    "Biryani",
    "North Indian & Breads",
    "Desserts",
  ]),
  priceRupees: z.number().min(5).max(2000),
  prepTimeMins: z.number().int().min(1).max(45),
  isQuickGrab: z.boolean(),
  dietaryTag: z.enum(["veg", "non_veg", "vegan"]),
  dailyStock: z.number().int().min(1).max(500),
  imageUrl: z.string().trim().min(1).max(300).optional(),
});

export const UpdateSlotSchema = z.object({
  maxOrders: z.number().int().min(1).max(200).optional(),
  isActive: z.boolean().optional(),
});
