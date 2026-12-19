import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { OrderStatus } from "@/types/canteen";

const QR_PREFIX = "TIUQR1";
const globalForQrSecret = globalThis as unknown as { __tiuQrSecret?: string };

function getQrSecret(): string {
  if (process.env.CANTEEN_QR_SECRET) {
    return process.env.CANTEEN_QR_SECRET;
  }
  if (!globalForQrSecret.__tiuQrSecret) {
    globalForQrSecret.__tiuQrSecret = randomBytes(32).toString("hex");
  }
  return globalForQrSecret.__tiuQrSecret;
}

export function getStaffPickupPin(): string {
  return process.env.STAFF_PICKUP_PIN ?? "TIUSTAFF24";
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Constant-time server verification of canteen staff authorization PIN.
 */
export function isAuthorizedStaffPin(pin: string): boolean {
  const candidate = pin.trim();
  if (!candidate) return false;
  return safeEqualText(candidate, getStaffPickupPin());
}

function computeSignature(orderId: string, nonce: string): string {
  return createHmac("sha256", getQrSecret())
    .update(`${orderId}.${nonce}`)
    .digest("hex")
    .slice(0, 24);
}

/**
 * Generate a unique, server-signed pickup QR payload bound to a specific order.
 */
export function signPickupQrToken(
  orderId: string,
  nonce = randomBytes(6).toString("hex")
): string {
  const sig = computeSignature(orderId, nonce);
  return `${QR_PREFIX}.${orderId}.${nonce}.${sig}`;
}

/**
 * Verify cryptographic integrity of a scanned pickup QR payload on the server.
 */
export function verifyPickupQrSignature(qrToken: string): {
  valid: boolean;
  orderId?: string;
} {
  const parts = qrToken.trim().split(".");
  if (parts.length !== 4) return { valid: false };
  const [prefix, orderId, nonce, sig] = parts;
  if (prefix !== QR_PREFIX || !orderId || !nonce || !sig) {
    return { valid: false };
  }
  const expected = computeSignature(orderId, nonce);
  if (!safeEqualText(sig, expected)) {
    return { valid: false };
  }
  return { valid: true, orderId };
}

export function isOrderCollected(status: OrderStatus): boolean {
  return status === "completed" || status === "picked_up";
}
