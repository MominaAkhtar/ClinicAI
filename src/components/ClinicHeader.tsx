"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, LogOut, Stethoscope } from "lucide-react";
import type { SessionUser, UserRole } from "@/lib/auth";

export interface ClinicHeaderProps {
  user: SessionUser;
  clinicDisplayDate: string;
}

const ROLE_STYLES: Record<UserRole, { label: string; badgeClass: string }> = {
  PATIENT: {
    label: "Patient",
    badgeClass: "bg-teal-50 text-teal-800 border-teal-200",
  },
  RECEPTION: {
    label: "Reception",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
  },
  DOCTOR: {
    label: "Doctor",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
};

export default function ClinicHeader({
  user,
  clinicDisplayDate,
}: ClinicHeaderProps) {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const roleInfo = ROLE_STYLES[user.role] ?? {
    label: user.role,
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  };

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
      });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Left: Clinic Logo & Name */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <Stethoscope className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
              ShifaCare Family Clinic
            </h1>
            <p className="text-xs font-medium text-slate-500">Islamabad</p>
          </div>
        </div>

        {/* Center/Right: Clinic Date Pill, User Info, Logout */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div
            className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800"
            data-testid="clinic-date-badge"
          >
            <Calendar className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>Clinic date: {clinicDisplayDate}</span>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-3 pr-1.5">
            <span className="text-xs font-semibold text-slate-800 sm:text-sm">
              {user.name}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${roleInfo.badgeClass}`}
            >
              {roleInfo.label}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isLoggingOut ? "Signing out..." : "Logout"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
