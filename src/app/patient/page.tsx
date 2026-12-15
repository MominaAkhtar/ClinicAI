import type { Metadata } from "next";
import { PatientDashboard } from "@/components/PatientDashboard";

export const metadata: Metadata = {
  title: "Patient Dashboard | ShifaCare – AI Clinic Booking Assistant",
};

export default function PatientPage() {
  return <PatientDashboard />;
}
