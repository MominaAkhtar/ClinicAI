import { Calendar, Clock, MapPin, Stethoscope } from "lucide-react";
import type { Appointment, AppointmentStatus } from "@/types";

interface AppointmentCardProps {
  appointment: Appointment;
}

const STATUS_STYLES: Record<
  AppointmentStatus,
  { bg: string; text: string; border: string }
> = {
  BOOKED: {
    bg: "bg-[#2E9D70]/12",
    text: "text-[#2E9D70]",
    border: "border-[#2E9D70]/25",
  },
  RESCHEDULED: {
    bg: "bg-[#4B91C8]/15",
    text: "text-[#24476A]",
    border: "border-[#4B91C8]/30",
  },
  CANCELLED: {
    bg: "bg-[#DC5555]/12",
    text: "text-[#DC5555]",
    border: "border-[#DC5555]/25",
  },
  COMPLETED: {
    bg: "bg-[#718096]/12",
    text: "text-[#718096]",
    border: "border-[#718096]/25",
  },
};

export function AppointmentCard({ appointment }: AppointmentCardProps) {
  const statusStyle = STATUS_STYLES[appointment.status];

  return (
    <article className="rounded-xl border border-[#E5EAF0] bg-white p-4 shadow-2xs transition-all hover:border-[#4B91C8]/45 hover:shadow-sm">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF2FA] text-[#24476A]"
            aria-hidden="true"
          >
            <Stethoscope size={18} />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-[#172D49]">
              {appointment.doctorName}
            </h3>
            <p className="truncate text-xs font-medium text-[#718096]">
              {appointment.speciality}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
        >
          {appointment.status}
        </span>
      </div>

      <div className="mt-3.5 space-y-1.5 border-t border-[#E5EAF0] pt-3 text-xs text-[#263445]">
        <div className="flex items-center gap-2">
          <Calendar
            size={14}
            className="shrink-0 text-[#4B91C8]"
            aria-hidden="true"
          />
          <span className="font-medium">{appointment.date}</span>
        </div>
        <div className="flex items-center gap-2">
          <Clock
            size={14}
            className="shrink-0 text-[#4B91C8]"
            aria-hidden="true"
          />
          <span className="font-medium">{appointment.time}</span>
        </div>
        {appointment.location ? (
          <div className="flex items-center gap-2 text-[#718096]">
            <MapPin size={14} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{appointment.location}</span>
          </div>
        ) : null}
      </div>
    </article>
  );
}
