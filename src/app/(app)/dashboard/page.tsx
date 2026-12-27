import { DashboardPage } from "@/components/app/Dashboard";
import { getAcceleratedHighlights } from "@/lib/accelerated-highlights";

export const metadata = { title: "Home" };

export default async function Dashboard() {
  return <DashboardPage highlights={await getAcceleratedHighlights()} />;
}
