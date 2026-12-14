import { NextResponse } from "next/server";
import { getCanteenStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const overview = getCanteenStore().getOverview();
  return NextResponse.json(overview, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
