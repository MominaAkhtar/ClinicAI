"use client";

import { Bot, Sparkles } from "lucide-react";
import { ProposalCard } from "@/components/ProposalCard";
import type {
  AppointmentProposal,
  ChatMessage as ChatMessageType,
} from "@/types";

interface ChatMessageProps {
  message: ChatMessageType;
  patientInitials: string;
  onConfirmProposal?: (proposal: AppointmentProposal) => void;
  onCancelProposal?: (proposal: AppointmentProposal) => void;
  onSelectPrompt?: (prompt: string) => void;
  disablePrompts?: boolean;
}

export function ChatMessage({
  message,
  patientInitials,
  onConfirmProposal,
  onCancelProposal,
  onSelectPrompt,
  disablePrompts = false,
}: ChatMessageProps) {
  const isPatient = message.sender === "patient";

  return (
    <div
      className={`flex items-start gap-2.5 sm:gap-3 ${
        isPatient ? "flex-row-reverse" : "flex-row"
      }`}
    >
      {/* Avatar */}
      {isPatient ? (
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#4B91C8] text-xs font-semibold text-white shadow-2xs"
          aria-hidden="true"
        >
          {patientInitials}
        </div>
      ) : (
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E5EAF0] bg-[#EAF2FA] text-[#24476A]"
          aria-hidden="true"
        >
          <Bot size={16} />
        </div>
      )}

      {/* Message Content & Optional Proposal Card */}
      <div
        className={`flex min-w-0 max-w-[86%] flex-col sm:max-w-[78%] ${
          isPatient ? "items-end" : "items-start"
        }`}
      >
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-2xs ${
            isPatient
              ? "rounded-tr-sm bg-[#24476A] text-white"
              : "rounded-tl-sm border border-[#E5EAF0] bg-[#F7F9FC] text-[#263445]"
          }`}
        >
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>

        {/* Inline Proposal Card */}
        {!isPatient && message.proposal ? (
          <ProposalCard
            proposal={message.proposal}
            onConfirm={onConfirmProposal}
            onCancel={onCancelProposal}
          />
        ) : null}

        {/* Suggested Prompt Pills */}
        {!isPatient &&
        message.suggestedPrompts &&
        message.suggestedPrompts.length > 0 &&
        onSelectPrompt ? (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {message.suggestedPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={disablePrompts}
                onClick={() => onSelectPrompt(prompt)}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[#4B91C8]/35 bg-[#EAF2FA]/60 px-3 py-1 text-xs font-medium text-[#24476A] transition-colors hover:border-[#4B91C8] hover:bg-[#EAF2FA] focus-visible:outline-2 focus-visible:outline-[#4B91C8] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Sparkles
                  size={12}
                  className="shrink-0 text-[#4B91C8]"
                  aria-hidden="true"
                />
                <span>{prompt}</span>
              </button>
            ))}
          </div>
        ) : null}

        {/* Timestamp */}
        <span className="mt-1.5 px-1 text-[11px] text-[#718096]">
          {isPatient ? "You" : "ShifaCare Assistant"} · {message.timestamp}
        </span>
      </div>
    </div>
  );
}
