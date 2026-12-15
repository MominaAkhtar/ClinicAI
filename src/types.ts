export type AppointmentStatus = "BOOKED" | "RESCHEDULED" | "CANCELLED" | "COMPLETED";

export interface Doctor {
  id: string;
  name: string;
  speciality: string;
  workingDays: string;
  workingHours: string;
  initials: string;
}

export interface Appointment {
  id: string;
  doctorName: string;
  speciality: string;
  date: string;
  time: string;
  status: AppointmentStatus;
  location?: string;
}

export type ProposalType = "BOOK" | "RESCHEDULE" | "CANCEL";

export type ProposalStatus =
  | "PENDING"
  | "PROCESSING"
  | "CONFIRMED"
  | "CANCELLED"
  | "ERROR";

export interface AppointmentSlot {
  date: string;
  time: string;
}

export interface AppointmentProposal {
  id: string;
  type: ProposalType;
  headline: string;
  doctorName: string;
  speciality: string;
  currentAppointment?: AppointmentSlot;
  proposedAppointment?: AppointmentSlot;
  note?: string;
  status: ProposalStatus;
  feedbackMessage?: string;
}

export type ChatSender = "patient" | "assistant";

export interface ChatMessage {
  id: string;
  sender: ChatSender;
  content: string;
  timestamp: string;
  proposal?: AppointmentProposal;
  suggestedPrompts?: string[];
}

export interface PatientProfile {
  id: string;
  name: string;
  email: string;
  initials: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe: boolean;
}
