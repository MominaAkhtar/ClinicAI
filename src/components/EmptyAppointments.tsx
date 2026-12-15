import { CalendarX2 } from "lucide-react";

export function EmptyAppointments() {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E5EAF0] bg-[#F7F9FC]/75 px-5 py-10 text-center">
      <div
        className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EAF2FA] text-[#4B91C8]"
        aria-hidden="true"
      >
        <CalendarX2 size={20} />
      </div>
      <p className="mt-3 text-sm font-semibold text-[#263445]">
        No upcoming appointments.
      </p>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#718096]">
        Your appointments will appear here once you book them.
      </p>
    </div>
  );
}
