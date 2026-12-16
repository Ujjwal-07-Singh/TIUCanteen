import { apiOk } from "@/lib/api-response";
import { summarizeMenuCategories } from "@/lib/menu-filter";
import { getCanteenStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const overview = getCanteenStore().getOverview();
  return apiOk({
    ...overview,
    categories: summarizeMenuCategories(overview.menu),
  });
}
