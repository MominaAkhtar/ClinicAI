"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CalendarX,
  Check,
  X,
} from "lucide-react";

export interface PendingProposal {
  id: string;
  action?: string;
  type?: string;
  status?: string;
  doctorName?: string;
  speciality?: string;
  specialty?: string;
  doctor?: {
    name?: string;
    speciality?: string;
    specialty?: string;
  };
  date?: string;
  time?: string;
  dateTimeDisplay?: string;
  toDate?: string;
  toTime?: string;
  toDisplay?: string;
  newDate?: string;
  newTime?: string;
  newSlotDisplay?: string;
  fromDate?: string;
  fromTime?: string;
  fromDisplay?: string;
  oldDate?: string;
  oldTime?: string;
  previousSlotDisplay?: string;
  reason?: string;
  summary?: string;
}

export interface ProposalCardProps {
  proposal: PendingProposal;
  onConfirmed: (message: string) => void;
  onCancelled: (message: string) => void;
  onConflict: (message: string) => void;
}

const FULL_WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const FULL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function formatReadableDateTime(
  dateStr?: string,
  timeStr?: string,
  prebuiltDisplay?: string
): string {
  if (prebuiltDisplay && prebuiltDisplay.trim()) {
    return prebuiltDisplay.trim();
  }
  if (!dateStr) {
    return timeStr || "Scheduled slot";
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!isoMatch) {
    return timeStr ? `${dateStr} at ${timeStr}` : dateStr;
  }

  const year = Number(isoMatch[1]);
  const month = Number(isoMatch[2]);
  const day = Number(isoMatch[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  if (Number.isNaN(utcDate.getTime())) {
    return timeStr ? `${dateStr} at ${timeStr}` : dateStr;
  }

  const weekday = FULL_WEEKDAYS[utcDate.getUTCDay()];
  const monthName = FULL_MONTHS[utcDate.getUTCMonth()];
  const formattedDate = `${weekday} ${day} ${monthName} ${year}`;
  return timeStr ? `${formattedDate} at ${timeStr}` : formattedDate;
}

function getProposalMeta(actionRaw?: string) {
  const normalized = (actionRaw || "BOOK").toUpperCase();
  if (normalized.includes("RESCHEDULE") || normalized.includes("MOVE")) {
    return {
      kind: "RESCHEDULE" as const,
      badgeLabel: "Confirm Reschedule",
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
      borderClass: "border-amber-200",
      Icon: CalendarClock,
    };
  }
  if (normalized.includes("CANCEL")) {
    return {
      kind: "CANCEL" as const,
      badgeLabel: "Confirm Cancellation",
      badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
      borderClass: "border-rose-200",
      Icon: CalendarX,
    };
  }
  return {
    kind: "BOOK" as const,
    badgeLabel: "Confirm New Booking",
    badgeClass: "bg-teal-50 text-teal-800 border-teal-200",
    borderClass: "border-teal-200",
    Icon: CalendarCheck,
  };
}

export default function ProposalCard({
  proposal,
  onConfirmed,
  onCancelled,
  onConflict,
}: ProposalCardProps) {
  const [inFlight, setInFlight] = useState<"confirm" | "cancel" | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const meta = getProposalMeta(proposal.action ?? proposal.type);
  const doctorName =
    proposal.doctorName || proposal.doctor?.name || "Clinic Doctor";
  const speciality =
    proposal.speciality ||
    proposal.specialty ||
    proposal.doctor?.speciality ||
    proposal.doctor?.specialty;

  const fromFormatted = formatReadableDateTime(
    proposal.fromDate ?? proposal.oldDate,
    proposal.fromTime ?? proposal.oldTime,
    proposal.fromDisplay ?? proposal.previousSlotDisplay
  );

  const toFormatted = formatReadableDateTime(
    proposal.toDate ?? proposal.newDate ?? proposal.date,
    proposal.toTime ?? proposal.newTime ?? proposal.time,
    proposal.toDisplay ?? proposal.newSlotDisplay ?? proposal.dateTimeDisplay
  );

  async function handleConfirm() {
    if (inFlight) return;
    setInFlight("confirm");
    setLocalError(null);

    try {
      const response = await fetch("/api/appointments/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposalId: proposal.id }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
        message?: string;
      };

      if (
        response.status === 409 ||
        data.code === "SLOT_TAKEN" ||
        data.error === "SLOT_TAKEN"
      ) {
        const conflictMsg =
          data.message ||
          "That slot was just taken by another patient. Please choose one of the updated available slots.";
        onConflict(conflictMsg);
        setInFlight(null);
        return;
      }

      if (!response.ok) {
        setLocalError(
          data.error || data.message || "Could not confirm your appointment."
        );
        setInFlight(null);
        return;
      }

      const successText =
        data.message ||
        (meta.kind === "CANCEL"
          ? "Appointment cancelled successfully."
          : meta.kind === "RESCHEDULE"
            ? "Appointment rescheduled and confirmed."
            : "Appointment booked and confirmed.");

      onConfirmed(successText);
    } catch {
      setLocalError("Network error while confirming. Please try again.");
      setInFlight(null);
    }
  }

  async function handleCancelProposal() {
    if (inFlight) return;
    setInFlight("cancel");
    setLocalError(null);

    try {
      const response = await fetch("/api/appointments/cancel-proposal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposalId: proposal.id }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          message?: string;
        };
        setLocalError(
          data.error || data.message || "Could not cancel this proposal."
        );
        setInFlight(null);
        return;
      }

      onCancelled("No changes were made.");
    } catch {
      setLocalError("Network error while cancelling. Please try again.");
      setInFlight(null);
    }
  }

  const BadgeIcon = meta.Icon;

  return (
    <div
      className={`rounded-2xl border ${meta.borderClass} bg-white p-4 shadow-sm`}
      data-testid="proposal-card"
    >
      {/* Header Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
        >
          <BadgeIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{meta.badgeLabel}</span>
        </span>
        <span className="text-[11px] font-medium text-slate-400">
          Pending Confirmation
        </span>
      </div>

      {/* Doctor & Details */}
      <div className="mt-3 space-y-2.5">
        <div>
          <p className="text-sm font-semibold text-slate-900">{doctorName}</p>
          {speciality && (
            <p className="text-xs font-medium text-slate-500">{speciality}</p>
          )}
        </div>

        {meta.kind === "RESCHEDULE" ? (
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs sm:text-sm">
            <div className="flex flex-col gap-1.5">
              <div>
                <span className="font-semibold text-slate-500">From: </span>
                <span className="font-medium text-slate-700 line-through decoration-slate-400">
                  {fromFormatted}
                </span>
              </div>
              <div className="flex items-start gap-1.5">
                <ArrowRight
                  className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                  aria-hidden="true"
                />
                <div>
                  <span className="font-semibold text-teal-800">To: </span>
                  <span className="font-semibold text-slate-900">
                    {toFormatted}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs sm:text-sm">
            <span className="font-semibold text-slate-600">Date &amp; Time: </span>
            <span className="font-semibold text-slate-900">{toFormatted}</span>
          </div>
        )}

        {proposal.reason && (
          <p className="text-xs text-slate-600">
            <span className="font-semibold text-slate-700">Reason: </span>
            {proposal.reason}
          </p>
        )}
      </div>

      {localError && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
        >
          <AlertTriangle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
            aria-hidden="true"
          />
          <span>{localError}</span>
        </div>
      )}

      {/* Action Buttons with double-click protection */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={inFlight !== null}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none sm:text-sm"
        >
          {inFlight === "confirm" ? (
            <>
              <span className="h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Confirm</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleCancelProposal}
          disabled={inFlight !== null}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-300 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none sm:text-sm"
        >
          {inFlight === "cancel" ? (
            <>
              <span className="h-3.5 w-3.5 rounded-full border-2 border-slate-500 border-t-transparent animate-spin" />
              <span>Cancelling...</span>
            </>
          ) : (
            <>
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Cancel</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
