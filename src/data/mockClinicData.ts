import type {
  Appointment,
  ChatMessage,
  Doctor,
  PatientProfile,
} from "@/types";

export const CLINIC_NAME = "ShifaCare Family Clinic";
export const CLINIC_SHORT_NAME = "ShifaCare";
export const CLINIC_DATE = "Tuesday, 15 December 2026";

export const DOCTORS: Doctor[] = [
  {
    id: "doc-nadia",
    name: "Dr. Nadia Rehman",
    speciality: "General Physician",
    workingDays: "Monday–Friday",
    workingHours: "10:00 AM–1:00 PM",
    initials: "NR",
  },
  {
    id: "doc-kashif",
    name: "Dr. Kashif Mir",
    speciality: "Dentist",
    workingDays: "Monday, Wednesday, Friday",
    workingHours: "3:00 PM–6:00 PM",
    initials: "KM",
  },
  {
    id: "doc-amna",
    name: "Dr. Amna Farooq",
    speciality: "Paediatrician",
    workingDays: "Tuesday, Thursday",
    workingHours: "11:00 AM–2:00 PM",
    initials: "AF",
  },
];

export const MOCK_PATIENT: PatientProfile = {
  id: "SC-2048",
  name: "Ayesha Siddiqui",
  email: "ayesha.siddiqui@shifacare.pk",
  initials: "AS",
};

export const INITIAL_APPOINTMENTS: Appointment[] = [
  {
    id: "apt-1001",
    doctorName: "Dr. Nadia Rehman",
    speciality: "General Physician",
    date: "Thursday, 17 December 2026",
    time: "11:00 AM",
    status: "BOOKED",
    location: "Room 102, ShifaCare Family Clinic",
  },
];

export const SUGGESTED_PROMPTS: string[] = [
  "Book an appointment",
  "Reschedule my appointment",
  "Check my appointments",
];

export const ASSISTANT_LOADING_STEPS: string[] = [
  "Understanding your request...",
  "Checking Dr. Nadia's availability...",
  "Finding available appointment slots...",
  "Preparing your appointment proposal...",
];

export const INITIAL_WELCOME_MESSAGE: ChatMessage = {
  id: "msg-welcome",
  sender: "assistant",
  content:
    "Hello! Welcome to ShifaCare. I'm your virtual clinic assistant. I can help you book, reschedule or cancel appointments. How can I help you today?",
  timestamp: "10:30 AM",
  suggestedPrompts: SUGGESTED_PROMPTS,
};

/**
 * Frontend-only preview generator for demonstrating chat states and proposal cards
 * before the backend AI & appointment endpoints are connected.
 * Never claims an appointment is actually saved or modifies the sidebar directly.
 */
export function buildPreviewAssistantReply(
  userText: string,
  currentAppointments: Appointment[],
): Omit<ChatMessage, "id" | "timestamp"> {
  const normalized = userText.toLowerCase();

  if (normalized.includes("reschedule")) {
    return {
      sender: "assistant",
      content: "Your requested appointment slot is available!",
      proposal: {
        id: `prop-reschedule-${Date.now()}`,
        type: "RESCHEDULE",
        headline: "Appointment Reschedule",
        doctorName: "Dr. Nadia Rehman",
        speciality: "General Physician",
        currentAppointment: {
          date: "Thursday, 17 December 2026",
          time: "11:00 AM",
        },
        proposedAppointment: {
          date: "Friday, 18 December 2026",
          time: "11:00 AM",
        },
        note: "Preview proposal — awaiting backend confirmation to update your schedule.",
        status: "PENDING",
      },
    };
  }

  if (normalized.includes("cancel")) {
    const existing = currentAppointments[0];
    return {
      sender: "assistant",
      content:
        "I've prepared a cancellation proposal for your upcoming visit. Please review and confirm if you'd like to proceed.",
      proposal: {
        id: `prop-cancel-${Date.now()}`,
        type: "CANCEL",
        headline: "Appointment Cancellation",
        doctorName: existing?.doctorName ?? "Dr. Nadia Rehman",
        speciality: existing?.speciality ?? "General Physician",
        currentAppointment: {
          date: existing?.date ?? "Thursday, 17 December 2026",
          time: existing?.time ?? "11:00 AM",
        },
        note: "Preview proposal — cancellation will only apply after backend confirmation.",
        status: "PENDING",
      },
    };
  }

  if (normalized.includes("book")) {
    const mentionsDentist =
      normalized.includes("dentist") || normalized.includes("kashif");
    const mentionsPaed =
      normalized.includes("paed") ||
      normalized.includes("ped") ||
      normalized.includes("amna") ||
      normalized.includes("child");

    if (mentionsDentist) {
      return {
        sender: "assistant",
        content: "Your requested appointment slot is available!",
        proposal: {
          id: `prop-book-${Date.now()}`,
          type: "BOOK",
          headline: "New Appointment Booking",
          doctorName: "Dr. Kashif Mir",
          speciality: "Dentist",
          proposedAppointment: {
            date: "Wednesday, 16 December 2026",
            time: "3:30 PM",
          },
          note: "Dr. Kashif Mir is available Monday, Wednesday, and Friday (3:00 PM–6:00 PM).",
          status: "PENDING",
        },
      };
    }

    if (mentionsPaed) {
      return {
        sender: "assistant",
        content: "Your requested appointment slot is available!",
        proposal: {
          id: `prop-book-${Date.now()}`,
          type: "BOOK",
          headline: "New Appointment Booking",
          doctorName: "Dr. Amna Farooq",
          speciality: "Paediatrician",
          proposedAppointment: {
            date: "Thursday, 17 December 2026",
            time: "12:00 PM",
          },
          note: "Dr. Amna Farooq is available Tuesday and Thursday (11:00 AM–2:00 PM).",
          status: "PENDING",
        },
      };
    }

    return {
      sender: "assistant",
      content: "Your requested appointment slot is available!",
      proposal: {
        id: `prop-book-${Date.now()}`,
        type: "BOOK",
        headline: "New Appointment Booking",
        doctorName: "Dr. Nadia Rehman",
        speciality: "General Physician",
        proposedAppointment: {
          date: "Wednesday, 16 December 2026",
          time: "10:30 AM",
        },
        note: "Preview proposal — booking requires backend confirmation.",
        status: "PENDING",
      },
    };
  }

  if (normalized.includes("check") || normalized.includes("appointment")) {
    if (currentAppointments.length === 0) {
      return {
        sender: "assistant",
        content:
          "You currently have no upcoming appointments listed in My Appointments. Would you like me to prepare a booking proposal with Dr. Nadia Rehman, Dr. Kashif Mir, or Dr. Amna Farooq?",
        suggestedPrompts: [
          "Book an appointment",
          "Book with Dr. Kashif Mir",
        ],
      };
    }

    const summary = currentAppointments
      .map(
        (apt) =>
          `${apt.doctorName} (${apt.speciality}) on ${apt.date} at ${apt.time} [${apt.status}]`,
      )
      .join("; ");

    return {
      sender: "assistant",
      content: `You currently have ${currentAppointments.length} upcoming appointment: ${summary}. Would you like to reschedule or cancel it?`,
      suggestedPrompts: [
        "Reschedule my appointment",
        "Cancel my appointment",
      ],
    };
  }

  return {
    sender: "assistant",
    content:
      "I can help you book with Dr. Nadia Rehman (General Physician), Dr. Kashif Mir (Dentist), or Dr. Amna Farooq (Paediatrician), or help reschedule or check your current appointments. Choose an option below or tell me which doctor and time you prefer.",
    suggestedPrompts: SUGGESTED_PROMPTS,
  };
}
