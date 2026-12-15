"use client";

import { useEffect, useRef, useState } from "react";
import { ChatWindow } from "@/components/ChatWindow";
import { MyAppointments } from "@/components/MyAppointments";
import { Navbar } from "@/components/Navbar";
import {
  ASSISTANT_LOADING_STEPS,
  buildPreviewAssistantReply,
  CLINIC_DATE,
  INITIAL_APPOINTMENTS,
  INITIAL_WELCOME_MESSAGE,
  MOCK_PATIENT,
} from "@/data/mockClinicData";
import type {
  Appointment,
  AppointmentProposal,
  ChatMessage,
  PatientProfile,
} from "@/types";

export interface ProposalActionResult {
  ok: boolean;
  message: string;
  updatedAppointments?: Appointment[];
}

interface PatientDashboardProps {
  patient?: PatientProfile;
  clinicDate?: string;
  initialAppointments?: Appointment[];
  initialMessages?: ChatMessage[];
  onSendMessage?: (
    text: string,
  ) => Promise<Omit<ChatMessage, "id" | "timestamp"> | null>;
  onConfirmProposal?: (
    proposal: AppointmentProposal,
  ) => Promise<ProposalActionResult>;
  onCancelProposal?: (
    proposal: AppointmentProposal,
  ) => Promise<ProposalActionResult>;
  onRefreshAppointments?: () => Promise<Appointment[]>;
  onLogout?: () => void;
}

function formatPreviewTime(): string {
  return "10:32 AM";
}

export function PatientDashboard({
  patient = MOCK_PATIENT,
  clinicDate = CLINIC_DATE,
  initialAppointments = INITIAL_APPOINTMENTS,
  initialMessages = [INITIAL_WELCOME_MESSAGE],
  onSendMessage,
  onConfirmProposal,
  onCancelProposal,
  onRefreshAppointments,
  onLogout,
}: PatientDashboardProps) {
  const [appointments, setAppointments] =
    useState<Appointment[]>(initialAppointments);
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [isAssistantLoading, setIsAssistantLoading] = useState(false);
  const [loadingStageIndex, setLoadingStageIndex] = useState(0);
  const [isRefreshingAppointments, setIsRefreshingAppointments] =
    useState(false);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((timer) => clearTimeout(timer));
      timersRef.current = [];
    };
  }, []);

  const updateProposalInMessages = (
    proposalId: string,
    patch: Partial<AppointmentProposal>,
  ) => {
    setMessages((prev) =>
      prev.map((msg) => {
        if (msg.proposal?.id !== proposalId) return msg;
        return {
          ...msg,
          proposal: {
            ...msg.proposal,
            ...patch,
          },
        };
      }),
    );
  };

  const handleSendMessage = async (rawText: string) => {
    const content = rawText.trim();
    if (!content || isAssistantLoading) return;

    const patientMessage: ChatMessage = {
      id: `msg-patient-${Date.now()}`,
      sender: "patient",
      content,
      timestamp: formatPreviewTime(),
    };

    setMessages((prev) => [...prev, patientMessage]);
    setIsAssistantLoading(true);
    setLoadingStageIndex(0);

    if (onSendMessage) {
      try {
        const reply = await onSendMessage(content);
        if (reply) {
          setMessages((prev) => [
            ...prev,
            {
              ...reply,
              id: `msg-assistant-${Date.now()}`,
              timestamp: formatPreviewTime(),
            },
          ]);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-error-${Date.now()}`,
            sender: "assistant",
            content:
              "I couldn't reach the clinic assistant service right now. Please try again in a moment.",
            timestamp: formatPreviewTime(),
          },
        ]);
      } finally {
        setIsAssistantLoading(false);
      }
      return;
    }

    // Frontend UI preview while /api/chat backend route is pending
    const step1 = setTimeout(() => setLoadingStageIndex(1), 500);
    const step2 = setTimeout(() => setLoadingStageIndex(2), 1050);
    const step3 = setTimeout(() => setLoadingStageIndex(3), 1600);
    const finish = setTimeout(() => {
      const previewReply = buildPreviewAssistantReply(content, appointments);
      setMessages((prev) => [
        ...prev,
        {
          ...previewReply,
          id: `msg-assistant-${Date.now()}`,
          timestamp: formatPreviewTime(),
        },
      ]);
      setIsAssistantLoading(false);
    }, 2150);

    timersRef.current.push(step1, step2, step3, finish);
  };

  const handleConfirmProposal = async (proposal: AppointmentProposal) => {
    updateProposalInMessages(proposal.id, {
      status: "PROCESSING",
      feedbackMessage: undefined,
    });

    if (onConfirmProposal) {
      try {
        const result = await onConfirmProposal(proposal);
        if (result.ok) {
          updateProposalInMessages(proposal.id, {
            status: "CONFIRMED",
            feedbackMessage: result.message,
          });
          if (result.updatedAppointments) {
            setAppointments(result.updatedAppointments);
          }
        } else {
          updateProposalInMessages(proposal.id, {
            status: "ERROR",
            feedbackMessage: result.message,
          });
        }
      } catch {
        updateProposalInMessages(proposal.id, {
          status: "ERROR",
          feedbackMessage:
            "Unable to confirm appointment due to a connection error. Please try again.",
        });
      }
      return;
    }

    // Placeholder callback while /api/appointments/confirm is pending
    const timer = setTimeout(() => {
      updateProposalInMessages(proposal.id, {
        status: "ERROR",
        feedbackMessage:
          "Backend booking service is not connected yet. Connect /api/appointments/confirm to finalize this request and update My Appointments.",
      });
    }, 900);
    timersRef.current.push(timer);
  };

  const handleCancelProposal = async (proposal: AppointmentProposal) => {
    updateProposalInMessages(proposal.id, {
      status: "PROCESSING",
      feedbackMessage: undefined,
    });

    if (onCancelProposal) {
      try {
        const result = await onCancelProposal(proposal);
        updateProposalInMessages(proposal.id, {
          status: result.ok ? "CANCELLED" : "ERROR",
          feedbackMessage: result.message,
        });
      } catch {
        updateProposalInMessages(proposal.id, {
          status: "ERROR",
          feedbackMessage: "Unable to cancel proposal. Please try again.",
        });
      }
      return;
    }

    const timer = setTimeout(() => {
      updateProposalInMessages(proposal.id, {
        status: "CANCELLED",
        feedbackMessage:
          "Proposal dismissed. Your existing appointments remain unchanged.",
      });
    }, 450);
    timersRef.current.push(timer);
  };

  const handleRefreshAppointments = async () => {
    if (isRefreshingAppointments) return;
    setIsRefreshingAppointments(true);

    if (onRefreshAppointments) {
      try {
        const latest = await onRefreshAppointments();
        setAppointments(latest);
      } finally {
        setIsRefreshingAppointments(false);
      }
      return;
    }

    const timer = setTimeout(() => {
      setIsRefreshingAppointments(false);
    }, 650);
    timersRef.current.push(timer);
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#263445]">
      <Navbar
        patient={patient}
        clinicDate={clinicDate}
        onLogout={onLogout}
      />

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,65%)_minmax(0,35%)]">
          {/* Left / Main Section (~65%): AI Chat Assistant */}
          <div className="min-w-0">
            <ChatWindow
              messages={messages}
              patientInitials={patient.initials}
              isLoading={isAssistantLoading}
              loadingStatusMessage={ASSISTANT_LOADING_STEPS[loadingStageIndex]}
              onSendMessage={handleSendMessage}
              onConfirmProposal={handleConfirmProposal}
              onCancelProposal={handleCancelProposal}
            />
          </div>

          {/* Right Section (~35%): My Appointments Sidebar */}
          <div className="min-w-0">
            <MyAppointments
              appointments={appointments}
              isRefreshing={isRefreshingAppointments}
              onRefresh={handleRefreshAppointments}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
