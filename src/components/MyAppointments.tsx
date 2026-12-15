"use client";

import { Clock, RefreshCw } from "lucide-react";
import { AppointmentCard } from "@/components/AppointmentCard";
import { EmptyAppointments } from "@/components/EmptyAppointments";
import { CLINIC_NAME, DOCTORS } from "@/data/mockClinicData";
import type { Appointment, Doctor } from "@/types";

interface MyAppointmentsProps {
  appointments: Appointment[];
  doctors?: Doctor[];
  isRefreshing?: boolean;
  onRefresh?: () => void;
}

export function MyAppointments({
  appointments,
  doctors = DOCTORS,
  isRefreshing = false,
  onRefresh,
}: MyAppointmentsProps) {
  const upcomingCount = appointments.filter(
    (apt) => apt.status !== "CANCELLED" && apt.status !== "COMPLETED",
  ).length;

  return (
    <aside aria-label="My Appointments" className="flex flex-col gap-4">
      {/* My Appointments Card */}
      <section className="rounded-2xl border border-[#E5EAF0] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-[#E5EAF0] pb-3.5">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold text-[#172D49]">
              My Appointments
            </h2>
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#EAF2FA] px-2 text-xs font-semibold text-[#24476A]">
              {upcomingCount}
            </span>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh appointments"
            title="Refresh appointments"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5EAF0] bg-[#F7F9FC] text-[#24476A] transition-colors hover:border-[#4B91C8]/50 hover:bg-[#EAF2FA] focus-visible:outline-2 focus-visible:outline-[#4B91C8] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              className={isRefreshing ? "animate-spin" : ""}
              aria-hidden="true"
            />
          </button>
        </div>

        <p className="mt-3 text-xs text-[#718096]">
          {upcomingCount === 1
            ? "1 upcoming appointment scheduled"
            : `${upcomingCount} upcoming appointments scheduled`}
        </p>

        <div className="mt-3.5 space-y-3">
          {appointments.length === 0 ? (
            <EmptyAppointments />
          ) : (
            appointments.map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
              />
            ))
          )}
        </div>
      </section>

      {/* Clinic Doctors & Hours Reference */}
      <section className="rounded-2xl border border-[#E5EAF0] bg-white p-4 shadow-sm sm:p-5">
        <div className="border-b border-[#E5EAF0] pb-3">
          <h3 className="text-sm font-semibold text-[#172D49]">
            Clinic Doctors &amp; Hours
          </h3>
          <p className="mt-0.5 text-xs text-[#718096]">{CLINIC_NAME}</p>
        </div>

        <ul className="mt-3.5 divide-y divide-[#E5EAF0]">
          {doctors.map((doctor) => (
            <li key={doctor.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF2FA] text-xs font-semibold text-[#24476A]"
                    aria-hidden="true"
                  >
                    {doctor.initials}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#263445] sm:text-sm">
                      {doctor.name}
                    </p>
                    <p className="truncate text-[11px] font-medium text-[#4B91C8]">
                      {doctor.speciality}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-1 pl-10 text-[11px] text-[#718096]">
                <span>{doctor.workingDays}</span>
                <span className="inline-flex items-center gap-1 font-medium text-[#263445]">
                  <Clock size={11} className="text-[#4B91C8]" aria-hidden="true" />
                  {doctor.workingHours}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}

export default MyAppointments;
