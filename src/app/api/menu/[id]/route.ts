import { apiError, apiOk } from "@/lib/api-response";
import { getCanteenStore, ValidationRuleError } from "@/lib/store";
import { ToggleMenuAvailabilitySchema } from "@/lib/validation";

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

  const parsed = ToggleMenuAvailabilitySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      parsed.error.issues[0]?.message ?? "Invalid menu availability payload.",
      400,
      "VALIDATION_ERROR"
    );
  }

  try {
    const item = getCanteenStore().toggleMenuAvailability(id, parsed.data);
    return apiOk({ item });
  } catch (err) {
    if (err instanceof ValidationRuleError) {
      const isNotFound = err.message === "Menu item not found.";
      return apiError(
        err.message,
        isNotFound ? 404 : 400,
        isNotFound ? "NOT_FOUND" : "VALIDATION_ERROR"
      );
    }
    return apiError("Failed to update menu item.", 500, "INTERNAL_ERROR");
  }
}
