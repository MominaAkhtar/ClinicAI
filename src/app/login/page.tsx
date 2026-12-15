import type { Metadata } from "next";
import { CalendarCheck, MessageSquareHeart, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/LoginForm";
import { ShifaCareLogo } from "@/components/ShifaCareLogo";
import { CLINIC_DATE, CLINIC_NAME, DOCTORS } from "@/data/mockClinicData";

export const metadata: Metadata = {
  title: "Sign In | ShifaCare – AI Clinic Booking Assistant",
};

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#263445]">
      <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-12">
        {/* Left Column: Clinic Branding & Welcome Message */}
        <section className="relative flex min-w-0 flex-col justify-between bg-[#24476A] px-5 py-6 text-white sm:px-10 sm:py-10 lg:col-span-6 lg:px-14 lg:py-14">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ShifaCareLogo
              variant="light"
              size="lg"
              subtitle={CLINIC_NAME}
            />
            <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-[#EAF2FA]">
              {CLINIC_DATE}
            </span>
          </div>

          <div className="my-6 max-w-lg sm:my-8 lg:my-12">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-[#EAF2FA]">
              Patient Appointment Portal
            </p>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-white sm:mt-5 sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
              Your Health, Our Priority.
            </h1>
            <p className="mt-2.5 text-sm font-medium text-[#EAF2FA] sm:mt-3 sm:text-lg">
              A smarter way to manage your clinic appointments.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[#EAF2FA]/80 sm:mt-4 sm:text-base">
              Book new consultations, reschedule existing visits, and check
              your upcoming clinic schedule through our dedicated AI appointment
              assistant — designed to save you time before you even step into
              the clinic.
            </p>

            {/* Key Capabilities */}
            <div className="mt-7 hidden grid-cols-1 gap-3 sm:grid sm:grid-cols-3">
              <div className="rounded-xl border border-white/15 bg-white/8 p-3.5">
                <MessageSquareHeart
                  size={18}
                  className="text-[#EAF2FA]"
                  aria-hidden="true"
                />
                <p className="mt-2 text-xs font-semibold text-white">
                  AI Assistant
                </p>
                <p className="mt-0.5 text-[11px] text-[#EAF2FA]/75">
                  Conversational booking &amp; rescheduling
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/8 p-3.5">
                <CalendarCheck
                  size={18}
                  className="text-[#EAF2FA]"
                  aria-hidden="true"
                />
                <p className="mt-2 text-xs font-semibold text-white">
                  Clear Proposals
                </p>
                <p className="mt-0.5 text-[11px] text-[#EAF2FA]/75">
                  Review slot changes before confirming
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/8 p-3.5">
                <ShieldCheck
                  size={18}
                  className="text-[#EAF2FA]"
                  aria-hidden="true"
                />
                <p className="mt-2 text-xs font-semibold text-white">
                  {DOCTORS.length} Specialists
                </p>
                <p className="mt-0.5 text-[11px] text-[#EAF2FA]/75">
                  General, Dental &amp; Paediatric care
                </p>
              </div>
            </div>
          </div>

          <div className="hidden border-t border-white/15 pt-5 text-xs text-[#EAF2FA]/75 sm:block">
            {CLINIC_NAME} · Care coordinated with clarity and trust
          </div>
        </section>

        {/* Right Column: Clean Login Card */}
        <section className="flex min-w-0 flex-col items-center justify-center px-4 py-8 sm:px-8 sm:py-10 lg:col-span-6 lg:px-12">
          <LoginForm />
        </section>
      </div>
    </div>
  );
}
