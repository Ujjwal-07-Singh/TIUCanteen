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
      "Invalid menu availability payload.",
      400,
      "VALIDATION_ERROR"
    );
  }

  try {
    const item = getCanteenStore().toggleMenuAvailability(id, parsed.data);
    return apiOk({ item });
  } catch (err) {
    if (err instanceof ValidationRuleError) {
      return apiError(err.message, 404, "NOT_FOUND");
    }
    return apiError("Failed to update menu item.", 500, "INTERNAL_ERROR");
  }
}
