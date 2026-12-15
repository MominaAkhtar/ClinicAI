"use client";

import { Calendar, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { ShifaCareLogo } from "@/components/ShifaCareLogo";
import { CLINIC_DATE, CLINIC_NAME } from "@/data/mockClinicData";
import type { PatientProfile } from "@/types";

interface NavbarProps {
  patient: PatientProfile;
  clinicDate?: string;
  onLogout?: () => void;
}

export function Navbar({
  patient,
  clinicDate = CLINIC_DATE,
  onLogout,
}: NavbarProps) {
  const router = useRouter();

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
      return;
    }
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5EAF0] bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: Logo and Clinic Name */}
        <div className="flex items-center">
          <ShifaCareLogo subtitle={CLINIC_NAME} size="md" />
        </div>

        {/* Center: Visible Clinic Date */}
        <div className="order-3 flex w-full items-center justify-center border-t border-[#E5EAF0] pt-2.5 sm:order-2 sm:w-auto sm:border-t-0 sm:pt-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E5EAF0] bg-[#EAF2FA]/65 px-3.5 py-1.5 text-xs font-medium text-[#24476A] sm:text-sm">
            <Calendar
              size={15}
              className="shrink-0 text-[#4B91C8]"
              aria-hidden="true"
            />
            <span>{clinicDate}</span>
          </div>
        </div>

        {/* Right: Patient Avatar, Name, and Logout */}
        <div className="order-2 flex items-center gap-2.5 sm:order-3 sm:gap-3.5">
          <div className="flex items-center gap-2.5 rounded-full border border-[#E5EAF0] bg-[#F7F9FC] py-1 pl-1.5 pr-3">
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#24476A] text-xs font-semibold text-white"
              aria-hidden="true"
            >
              {patient.initials}
            </div>
            <div className="hidden text-left sm:block">
              <p className="text-xs font-semibold leading-tight text-[#263445]">
                {patient.name}
              </p>
              <p className="text-[11px] leading-tight text-[#718096]">
                Patient · {patient.id}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#263445] sm:hidden">
              {patient.name.split(" ")[0]}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E5EAF0] bg-white px-3 py-1.5 text-xs font-medium text-[#263445] transition-colors hover:border-[#DC5555]/40 hover:bg-[#DC5555]/5 hover:text-[#DC5555] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B91C8] sm:text-sm"
            aria-label="Log out"
          >
            <LogOut size={15} aria-hidden="true" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
