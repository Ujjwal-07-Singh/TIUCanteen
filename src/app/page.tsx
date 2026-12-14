import { StudentHomeClient } from "@/components/StudentHomeClient";
import { getCanteenStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const overview = getCanteenStore().getOverview();
  return <StudentHomeClient initialOverview={overview} />;
}
