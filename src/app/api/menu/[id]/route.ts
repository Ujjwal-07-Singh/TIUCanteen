import { NextResponse } from "next/server";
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
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = ToggleMenuAvailabilitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid menu availability payload." },
      { status: 400 }
    );
  }

  try {
    const item = getCanteenStore().toggleMenuAvailability(id, parsed.data);
    return NextResponse.json({ item });
  } catch (err) {
    if (err instanceof ValidationRuleError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Failed to update menu item." },
      { status: 500 }
    );
  }
}
