import { z } from "zod";
import { getDictionary, type Locale } from "@/lib/i18n";
import { TIME_24H_REGEX } from "@/lib/slots";

export const OrderItemInputSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(20),
});

export const PaymentMethodSchema = z.enum([
  "card",
  "campus_wallet",
  "upi",
  "counter_pay",
]);

export const SplitBillMemberInputSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().trim().min(1).max(60),
  studentId: z.string().trim().max(30).optional(),
  paymentMethod: PaymentMethodSchema,
  cardLast4: z
    .string()
    .regex(/^\d{4}$/, "Enter last 4 digits of card")
    .optional(),
  paid: z.boolean(),
});

export const SplitBillInputSchema = z.object({
  mode: z.enum(["equal", "by_item"]),
  members: z
    .array(SplitBillMemberInputSchema)
    .min(2)
    .max(12)
    .refine(
      (members) => new Set(members.map((m) => m.id)).size === members.length,
      "Duplicate split bill member IDs are not allowed"
    ),
  /** Map of menuItemId -> memberId for "by_item" mode; unassigned items split evenly. */
  assignments: z.record(z.string(), z.string()).optional(),
});

export const CreateOrderSchema = z.object({
  studentName: z.string().trim().min(2, "Enter your name").max(60),
  studentId: z
    .string()
    .trim()
    .min(3, "Enter your TIU Roll / Student ID")
    .max(30),
  slotId: z.string().min(1, "Select a pickup break slot"),
  paymentMethod: PaymentMethodSchema,
  items: z.array(OrderItemInputSchema).min(1, "Cart cannot be empty").max(25),
  splitBill: SplitBillInputSchema.optional(),
  idempotencyKey: z.string().trim().min(4).max(100).optional(),
});

export const UpdateOrderStatusSchema = z.object({
  status: z.enum([
    "pending",
    "preparing",
    "ready",
    "picked_up",
    "completed",
    "cancelled",
  ]),
});

export const VerifyQrPickupSchema = z.object({
  qrToken: z
    .string()
    .trim()
    .min(10, "Scan or paste a valid order pickup QR code")
    .max(200),
  staffPin: z.string().trim().min(4, "Enter staff authorization PIN").max(64),
});

export const ToggleMenuAvailabilitySchema = z
  .object({
    isAvailable: z.boolean().optional(),
    dailyStock: z.number().int().min(0).max(500).optional(),
  })
  .refine(
    (data) => data.isAvailable !== undefined || data.dailyStock !== undefined,
    { message: "Provide isAvailable or dailyStock to update." }
  );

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
  imageUrl: z
    .string()
    .trim()
    .regex(
      /^\/images\/[a-zA-Z0-9/_-]+\.(jpg|jpeg|png|webp)$/,
      "Image URL must be a valid local /images/ asset path"
    )
    .max(300)
    .optional(),
});

const SlotTimeString = z
  .string()
  .regex(TIME_24H_REGEX, "Use 24-hour HH:MM time (e.g. 11:15)");

export const CreateSlotSchema = z
  .object({
    breakName: z.string().trim().min(2, "Enter break name").max(50),
    startTime: SlotTimeString,
    endTime: SlotTimeString,
    maxOrders: z.number().int().min(1).max(200),
    isActive: z.boolean().optional(),
  })
  .refine((data) => data.endTime > data.startTime, {
    message: "End time must be after start time",
    path: ["endTime"],
  });

export const UpdateSlotSchema = z
  .object({
    breakName: z.string().trim().min(2).max(50).optional(),
    startTime: SlotTimeString.optional(),
    endTime: SlotTimeString.optional(),
    maxOrders: z.number().int().min(1).max(200).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: "Provide at least one field to update.",
  })
  .refine(
    (data) =>
      !(data.startTime && data.endTime) || data.endTime > data.startTime,
    {
      message: "End time must be after start time",
      path: ["endTime"],
    }
  );

export function validateCheckoutSubmission(params: {
  studentName: string;
  studentId: string;
  paymentMethod?: string;
  cardLast4?: string;
  splitEnabled: boolean;
  splitMembers: Array<{
    name: string;
    paymentMethod: string;
    cardLast4?: string;
  }>;
  locale?: Locale;
}): string | null {
  const msgs = getDictionary(params.locale ?? "en").validation;
  const trimmedName = params.studentName.trim();
  const trimmedId = params.studentId.trim();
  if (trimmedName.length < 2) {
    return msgs.nameMin;
  }
  if (trimmedName.length > 60) {
    return msgs.nameMax;
  }
  if (trimmedId.length < 3) {
    return msgs.idMin;
  }
  if (trimmedId.length > 30) {
    return msgs.idMax;
  }
  if (!params.splitEnabled && params.paymentMethod === "card") {
    const digits = (params.cardLast4 ?? "").trim();
    if (digits.length > 0 && !/^\d{4}$/.test(digits)) {
      return msgs.cardDigits;
    }
  }
  if (params.splitEnabled) {
    for (const member of params.splitMembers) {
      if (member.paymentMethod === "card") {
        const digits = (member.cardLast4 ?? "").trim();
        if (digits.length > 0 && !/^\d{4}$/.test(digits)) {
          return msgs.splitCardDigits(member.name.trim() || "student");
        }
      }
    }
    if (params.splitMembers.length < 2 || params.splitMembers.length > 12) {
      return msgs.splitMembersCount;
    }
  }
  return null;
}
