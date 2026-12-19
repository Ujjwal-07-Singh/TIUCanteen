import { apiError, apiOk } from "@/lib/api-response";
import { isAuthorizedStaffPin } from "@/lib/pickup-qr";
import { getCanteenStore, QrVerificationError } from "@/lib/store";
import { VerifyQrPickupSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid JSON request body.", 400, "INVALID_JSON");
  }

  const parsed = VerifyQrPickupSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      parsed.error.issues[0]?.message ?? "Invalid QR pickup request.",
      400,
      "VALIDATION_ERROR",
      { issues: parsed.error.issues }
    );
  }

  // Server-side staff authorization gate before inspecting or mutating orders
  if (!isAuthorizedStaffPin(parsed.data.staffPin)) {
    return apiError(
      "Unauthorized: valid canteen staff PIN is required to scan pickup QR codes.",
      401,
      "UNAUTHORIZED"
    );
  }

  try {
    const order = getCanteenStore().verifyQrPickup(parsed.data.qrToken);
    return apiOk({
      order,
      message: `Pickup verified! Order #${order.tokenCode} (${order.studentName}) is now Completed.`,
    });
  } catch (err) {
    if (err instanceof QrVerificationError) {
      return apiError(err.message, err.httpStatus, err.code, {
        ...(err.order ? { order: err.order } : {}),
      });
    }
    return apiError(
      "Failed to verify pickup QR code.",
      500,
      "INTERNAL_ERROR"
    );
  }
}
