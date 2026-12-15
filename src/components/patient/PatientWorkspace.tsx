"use client";

import { useCallback, useState } from "react";
import { Clock, MapPin, UserCheck } from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import ClinicHeader from "@/components/ClinicHeader";
import ChatPanel from "@/components/patient/ChatPanel";
import MyAppointmentsPanel from "@/components/patient/MyAppointmentsPanel";

export interface PatientWorkspaceProps {
  user: SessionUser;
  clinicDisplayDate: string;
}

const CLINIC_DOCTORS = [
  {
    name: "Dr. Nadia Rehman",
    speciality: "General Physician",
    hours: "Mon – Sat · 09:00 – 17:00",
  },
  {
    name: "Dr. Kashif",
    speciality: "Dentistry",
    hours: "Mon – Sat · 10:00 – 18:00",
  },
  {
    name: "Dr. Amna",
    speciality: "Pediatrics",
    hours: "Mon – Sat · 09:00 – 16:00",
  },
] as const;

export default function PatientWorkspace({
  user,
  clinicDisplayDate,
}: PatientWorkspaceProps) {
  const [appointmentsRefreshTrigger, setAppointmentsRefreshTrigger] =
    useState(0);

  const refreshAppointments = useCallback(() => {
    setAppointmentsRefreshTrigger((prev) => prev + 1);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <ClinicHeader user={user} clinicDisplayDate={clinicDisplayDate} />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left / Main Column (8 cols): AI Chat Workspace */}
          <div className="lg:col-span-8">
            <ChatPanel
              patientName={user.name}
              onAppointmentsChanged={refreshAppointments}
            />
          </div>

          {/* Right Sidebar (4 cols): My Appointments + Clinic Doctors & Hours */}
          <aside className="space-y-5 lg:col-span-4">
            <MyAppointmentsPanel refreshTrigger={appointmentsRefreshTrigger} />

            <section
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              aria-labelledby="clinic-hours-heading"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck
                    className="h-4 w-4 text-teal-700"
                    aria-hidden="true"
                  />
                  <h2
                    id="clinic-hours-heading"
                    className="text-base font-semibold text-slate-900"
                  >
                    Clinic Doctors &amp; Hours
                  </h2>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>ShifaCare Family Clinic, Islamabad</span>
              </div>

              <ul className="mt-3.5 divide-y divide-slate-100">
                {CLINIC_DOCTORS.map((doc) => (
                  <li key={doc.name} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-800">
                        {doc.name}
                      </p>
                      <span className="text-xs font-medium text-teal-700">
                        {doc.speciality}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <Clock
                        className="h-3 w-3 text-slate-400"
                        aria-hidden="true"
                      />
                      <span>{doc.hours}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
