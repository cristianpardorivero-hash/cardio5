import { getPatients } from "@/lib/data";
import { PatientsListClient } from "@/components/patients/patients-list-client";

export default async function PatientsPage() {
  const patients = await getPatients();

  return <PatientsListClient patients={patients} />;
}
