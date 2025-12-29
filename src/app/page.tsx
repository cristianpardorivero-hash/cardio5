import { getPatients } from "@/lib/data";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export default async function DashboardPage() {
  const patients = await getPatients();

  return <DashboardClient patients={patients} />;
}
