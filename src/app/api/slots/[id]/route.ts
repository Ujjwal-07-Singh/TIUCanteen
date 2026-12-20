import { apiError, apiOk } from "@/lib/api-response";
import { getCanteenStore, ValidationRuleError } from "@/lib/store";
import { UpdateSlotSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid JSON request body.", 400, "INVALID_JSON");
  }

  const parsed = UpdateSlotSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      parsed.error.issues[0]?.message ?? "Invalid pickup slot update.",
      400,
      "VALIDATION_ERROR"
    );
  }

  try {
    const slot = getCanteenStore().updateSlot(id, parsed.data);
    return apiOk({ slot });
  } catch (err) {
    if (err instanceof ValidationRuleError) {
      const isMissing = err.message === "Pickup slot not found.";
      return apiError(
        err.message,
        isMissing ? 404 : 400,
        isMissing ? "NOT_FOUND" : "INVALID_SLOT_UPDATE"
      );
    }
    return apiError("Failed to update pickup slot.", 500, "INTERNAL_ERROR");
  }
}
