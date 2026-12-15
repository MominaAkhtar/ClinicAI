import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getClinicDisplayDate, getSessionUser } from "@/lib/auth";
import PatientWorkspace from "@/components/patient/PatientWorkspace";

async function PatientPageContent() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }
  if (user.role === "RECEPTION") {
    redirect("/reception");
  }
  if (user.role === "DOCTOR") {
    redirect("/doctor");
  }

  const clinicDisplayDate = getClinicDisplayDate();

  return (
    <PatientWorkspace user={user} clinicDisplayDate={clinicDisplayDate} />
  );
}

export default function PatientPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
            <span className="h-4 w-4 rounded-full border-2 border-teal-700 border-t-transparent animate-spin" />
            <span>Loading Patient Workspace...</span>
          </div>
        </div>
      }
    >
      <PatientPageContent />
    </Suspense>
  );
}
