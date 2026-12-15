"use client";

import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CalendarX,
  CheckCircle2,
  Clock,
  Loader2,
  Stethoscope,
  XCircle,
} from "lucide-react";
import type { AppointmentProposal } from "@/types";

interface ProposalCardProps {
  proposal: AppointmentProposal;
  onConfirm?: (proposal: AppointmentProposal) => void;
  onCancel?: (proposal: AppointmentProposal) => void;
}

export function ProposalCard({
  proposal,
  onConfirm,
  onCancel,
}: ProposalCardProps) {
  const isProcessing = proposal.status === "PROCESSING";
  const isConfirmed = proposal.status === "CONFIRMED";
  const isCancelled = proposal.status === "CANCELLED";
  const isError = proposal.status === "ERROR";
  const showActions = !isConfirmed && !isCancelled;

  const typeConfig = {
    RESCHEDULE: {
      icon: CalendarClock,
      headerBg: "bg-[#EAF2FA]/80",
      badgeBg: "bg-[#4B91C8]/15 text-[#24476A]",
      badgeLabel: "Reschedule",
    },
    BOOK: {
      icon: CalendarCheck,
      headerBg: "bg-[#2E9D70]/10",
      badgeBg: "bg-[#2E9D70]/15 text-[#2E9D70]",
      badgeLabel: "New Booking",
    },
    CANCEL: {
      icon: CalendarX,
      headerBg: "bg-[#E9A23B]/12",
      badgeBg: "bg-[#E9A23B]/20 text-[#9A6312]",
      badgeLabel: "Cancellation",
    },
  }[proposal.type];

  const HeaderIcon = typeConfig.icon;

  const statusPill = () => {
    switch (proposal.status) {
      case "PROCESSING":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#4B91C8]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#24476A]">
            <Loader2 size={11} className="animate-spin" aria-hidden="true" />
            Processing
          </span>
        );
      case "CONFIRMED":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#2E9D70]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#2E9D70]">
            <CheckCircle2 size={11} aria-hidden="true" />
            Confirmed
          </span>
        );
      case "CANCELLED":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#718096]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#718096]">
            Dismissed
          </span>
        );
      case "ERROR":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#DC5555]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#DC5555]">
            Needs Attention
          </span>
        );
      default:
        return (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${typeConfig.badgeBg}`}
          >
            {typeConfig.badgeLabel}
          </span>
        );
    }
  };

  return (
    <div className="mt-3 w-full max-w-xl overflow-hidden rounded-2xl border border-[#E5EAF0] bg-white shadow-xs">
      {/* Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EAF0] px-4 py-3 ${typeConfig.headerBg}`}
      >
        <div className="flex items-center gap-2">
          <HeaderIcon size={17} className="text-[#24476A]" aria-hidden="true" />
          <h4 className="text-sm font-semibold text-[#172D49]">
            {proposal.headline}
          </h4>
        </div>
        {statusPill()}
      </div>

      {/* Body */}
      <div className="space-y-4 p-4">
        {/* Doctor & Speciality */}
        <div className="flex items-center gap-3 rounded-xl border border-[#E5EAF0] bg-[#F7F9FC]/70 px-3.5 py-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#24476A] text-white"
            aria-hidden="true"
          >
            <Stethoscope size={17} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#263445]">
              <span className="font-medium text-[#718096]">Doctor: </span>
              {proposal.doctorName}
            </p>
            <p className="truncate text-xs text-[#718096]">
              <span>Speciality: </span>
              <span className="font-medium text-[#24476A]">
                {proposal.speciality}
              </span>
            </p>
          </div>
        </div>

        {/* Appointment Slot Comparison */}
        {proposal.type === "RESCHEDULE" &&
        proposal.currentAppointment &&
        proposal.proposedAppointment ? (
          <div className="grid grid-cols-1 items-stretch gap-2.5 sm:grid-cols-[1fr_auto_1fr]">
            {/* Current Appointment */}
            <div className="rounded-xl border border-[#E5EAF0] bg-[#F7F9FC] p-3">
              <span className="inline-block rounded-md bg-[#E5EAF0]/70 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#718096]">
                Current Appointment
              </span>
              <p className="mt-2 text-sm font-medium text-[#718096] line-through decoration-[#718096]/60">
                {proposal.currentAppointment.date}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#718096]">
                <Clock size={13} aria-hidden="true" />
                <span>{proposal.currentAppointment.time}</span>
              </p>
            </div>

            {/* Transition Arrow */}
            <div className="flex items-center justify-center py-0.5 text-[#4B91C8]">
              <ArrowRight
                size={18}
                className="rotate-90 sm:rotate-0"
                aria-hidden="true"
              />
            </div>

            {/* Proposed Appointment */}
            <div className="rounded-xl border border-[#4B91C8]/45 bg-[#EAF2FA]/75 p-3">
              <span className="inline-block rounded-md bg-[#4B91C8]/20 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#24476A]">
                Proposed Appointment
              </span>
              <p className="mt-2 text-sm font-semibold text-[#172D49]">
                {proposal.proposedAppointment.date}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#24476A]">
                <Clock size={13} className="text-[#4B91C8]" aria-hidden="true" />
                <span>{proposal.proposedAppointment.time}</span>
              </p>
            </div>
          </div>
        ) : null}

        {proposal.type === "BOOK" && proposal.proposedAppointment ? (
          <div className="rounded-xl border border-[#4B91C8]/45 bg-[#EAF2FA]/75 p-3.5">
            <span className="inline-block rounded-md bg-[#2E9D70]/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#2E9D70]">
              Proposed Appointment
            </span>
            <p className="mt-2 text-sm font-semibold text-[#172D49]">
              {proposal.proposedAppointment.date}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#24476A]">
              <Clock size={13} className="text-[#4B91C8]" aria-hidden="true" />
              <span>{proposal.proposedAppointment.time}</span>
            </p>
          </div>
        ) : null}

        {proposal.type === "CANCEL" && proposal.currentAppointment ? (
          <div className="rounded-xl border border-[#E9A23B]/45 bg-[#E9A23B]/10 p-3.5">
            <span className="inline-block rounded-md bg-[#E9A23B]/20 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#9A6312]">
              Appointment to Cancel
            </span>
            <p className="mt-2 text-sm font-semibold text-[#172D49]">
              {proposal.currentAppointment.date}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#263445]">
              <Clock size={13} className="text-[#E9A23B]" aria-hidden="true" />
              <span>{proposal.currentAppointment.time}</span>
            </p>
          </div>
        ) : null}

        {proposal.note ? (
          <p className="text-xs leading-relaxed text-[#718096]">
            {proposal.note}
          </p>
        ) : null}

        {/* Feedback Banners */}
        {isError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#DC5555]/30 bg-[#DC5555]/8 px-3 py-2.5 text-xs text-[#DC5555]"
          >
            <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              {proposal.feedbackMessage ??
                "Could not reach the clinic booking service. Please try again."}
            </span>
          </div>
        ) : null}

        {isConfirmed ? (
          <div className="flex items-start gap-2 rounded-xl border border-[#2E9D70]/30 bg-[#2E9D70]/10 px-3 py-2.5 text-xs font-medium text-[#2E9D70]">
            <CheckCircle2 size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              {proposal.feedbackMessage ??
                "Confirmation submitted to clinic system."}
            </span>
          </div>
        ) : null}

        {isCancelled ? (
          <div className="flex items-start gap-2 rounded-xl border border-[#E5EAF0] bg-[#F7F9FC] px-3 py-2.5 text-xs font-medium text-[#718096]">
            <XCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              {proposal.feedbackMessage ??
                "Proposal cancelled. Your existing appointments remain unchanged."}
            </span>
          </div>
        ) : null}

        {/* Action Buttons */}
        {showActions ? (
          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => onConfirm?.(proposal)}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#2E9D70] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#25845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E9D70] disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              {isProcessing ? (
                <>
                  <Loader2
                    size={15}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                  <span>Processing...</span>
                </>
              ) : (
                <span>
                  {proposal.type === "CANCEL"
                    ? "Confirm Cancellation"
                    : "Confirm Appointment"}
                </span>
              )}
            </button>

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => onCancel?.(proposal)}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#E5EAF0] bg-white px-4 py-2 text-xs font-semibold text-[#263445] transition-colors hover:border-[#DC5555]/40 hover:bg-[#DC5555]/5 hover:text-[#DC5555] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B91C8] disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              Cancel
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default ProposalCard;
