/**
 * Shared TypeScript API & UI contract for ShifaCare Family Clinic.
 * Owned by Dev 2; consumed by Dev 1 (DB/Engine), Dev 3 (Auth/Patient UI), and Dev 4 (Reception UI).
 */

export type UserRole = "PATIENT" | "RECEPTION" | "DOCTOR";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface DoctorDTO {
  id: string;
  name: string;
  speciality: string;
  workingDays: number[]; // 0 = Sun, 1 = Mon, ..., 6 = Sat
  workingDaysLabel: string; // e.g., "Mon - Fri"
  startHour: number; // e.g., 10
  endHour: number; // e.g., 13
  hoursLabel: string; // e.g., "10:00 - 13:00"
}

export type AppointmentStatus = "BOOKED" | "CANCELLED";

export interface AppointmentDTO {
  id: string;
  doctorId: string;
  doctorName: string;
  doctorSpeciality: string;
  patientId: string;
  patientName?: string;
  startTime: string; // ISO-8601 string
  formattedStart: string; // e.g., "Friday 18 December 2026 at 11:00"
  status: AppointmentStatus;
  reason: string | null;
}

export interface AlternativeSlotDTO {
  dateYYYYMMDD: string; // e.g., "2026-12-18"
  timeHHMM: string; // e.g., "11:30"
  startTimeIso: string; // e.g., "2026-12-18T11:30:00+05:00"
  formatted: string; // e.g., "Friday 18 December 2026 at 11:30"
}

export type ProposalAction = "CREATE" | "RESCHEDULE" | "CANCEL";
export type ProposalStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED";

export interface ProposalCardDTO {
  id: string;
  action: ProposalAction;
  doctorId: string;
  doctorName: string;
  doctorSpeciality: string;
  appointmentId?: string | null;
  oldStartTime?: string | null;
  formattedOldStart?: string | null;
  newStartTime?: string | null;
  formattedNewStart?: string | null;
  reason?: string | null;
  status: ProposalStatus;
}

export interface ChatMessageDTO {
  id: string;
  role: "user" | "assistant";
  content: string;
  proposal?: ProposalCardDTO | null;
  createdAt: string;
}

export type SlotUnavailableReason =
  | "CLINIC_CLOSED"
  | "DOCTOR_OFF_DAY"
  | "PAST_DATE";

export interface SlotCheckResult {
  open: boolean;
  reason?: SlotUnavailableReason;
  message?: string;
  doctor: DoctorDTO;
  dateYYYYMMDD: string;
  formattedDate: string;
  availableSlots: string[]; // ["10:00", "10:30", ...]
  bookedSlots: string[]; // ["11:00", ...]
  alternatives: AlternativeSlotDTO[];
}

export interface ChangeLogDTO {
  id: string;
  appointmentId: string;
  action: "CREATED" | "RESCHEDULED" | "CANCELLED";
  oldStart: string | null;
  formattedOldStart?: string | null;
  newStart: string | null;
  formattedNewStart?: string | null;
  performedBy: string;
  createdAt: string;
  summary?: string;
}

export type ClinicToolName =
  | "list_doctors"
  | "get_my_appointments"
  | "get_available_slots"
  | "propose_change"
  | "resolve_pending_proposal";

/**
 * Default human-readable loading labels per tool.
 * For dynamic date/doctor-aware labels, use `getToolProgressLabel(toolName, args)` in `src/lib/ai-tools.ts`.
 */
export const TOOL_PROGRESS_MESSAGES: Record<ClinicToolName, string> = {
  list_doctors: "Checking ShifaCare clinic doctors and schedules...",
  get_my_appointments: "Checking your current appointments...",
  get_available_slots: "Checking doctor availability...",
  propose_change: "Verifying slot and preparing your confirmation details...",
  resolve_pending_proposal: "Saving your appointment change...",
};

/**
 * Request body accepted by `POST /api/chat`.
 * Supports either `{ message: string }` (recommended) or `{ messages: [...] }`.
 */
export type ChatRequestBody =
  | { message: string }
  | { messages: Array<{ role: "user" | "assistant"; content: string }> };

/**
 * NDJSON streaming events returned by `POST /api/chat` (`Content-Type: application/x-ndjson`).
 *
 * Client parsing snippet for Dev 3:
 * ```ts
 * const res = await fetch("/api/chat", {
 *   method: "POST",
 *   headers: { "Content-Type": "application/json" },
 *   body: JSON.stringify({ message }),
 * });
 * const reader = res.body!.getReader();
 * const decoder = new TextDecoder();
 * let buffer = "";
 * while (true) {
 *   const { value, done } = await reader.read();
 *   if (done) break;
 *   buffer += decoder.decode(value, { stream: true });
 *   const lines = buffer.split("\n");
 *   buffer = lines.pop() ?? "";
 *   for (const line of lines) {
 *     if (!line.trim()) continue;
 *     const event = JSON.parse(line) as ChatStreamEvent;
 *     // Handle event.type: "status" | "text" | "proposal" | "appointments_updated" | "done" | "error"
 *   }
 * }
 * ```
 */
export type ChatStreamEvent =
  | { type: "status"; label: string; toolName?: ClinicToolName }
  | { type: "text"; delta: string }
  | { type: "proposal"; proposal: ProposalCardDTO }
  | {
      type: "appointments_updated";
      action: ProposalAction;
      appointment: AppointmentDTO;
    }
  | {
      type: "done";
      messageId: string;
      content: string;
      proposal: ProposalCardDTO | null;
    }
  | { type: "error"; message: string };

export interface ChatHistoryResponse {
  messages: ChatMessageDTO[];
  activeProposal: ProposalCardDTO | null;
}

export interface MyAppointmentsResponse {
  appointments: AppointmentDTO[];
  activeProposal: ProposalCardDTO | null;
  clinicToday: string; // e.g., "2026-12-15"
}

export type ConfirmProposalResponse =
  | {
      ok: true;
      appointment: AppointmentDTO;
      action: ProposalAction;
      message: string;
    }
  | {
      ok: false;
      code: "SLOT_TAKEN" | "NOT_FOUND" | "INVALID_SLOT" | "VALIDATION_ERROR";
      message: string;
      alternatives?: AlternativeSlotDTO[];
    };

export type CancelProposalResponse =
  | { ok: true; message: string }
  | { ok: false; message: string };
