"use client";

import { useEffect, useRef } from "react";
import { Bot, Sparkles } from "lucide-react";
import { ChatInput } from "@/components/ChatInput";
import { ChatMessage } from "@/components/ChatMessage";
import { TypingIndicator } from "@/components/TypingIndicator";
import { SUGGESTED_PROMPTS } from "@/data/mockClinicData";
import type {
  AppointmentProposal,
  ChatMessage as ChatMessageType,
} from "@/types";

interface ChatWindowProps {
  messages: ChatMessageType[];
  patientInitials: string;
  isLoading?: boolean;
  loadingStatusMessage?: string;
  onSendMessage: (content: string) => void;
  onConfirmProposal?: (proposal: AppointmentProposal) => void;
  onCancelProposal?: (proposal: AppointmentProposal) => void;
}

export function ChatWindow({
  messages,
  patientInitials,
  isLoading = false,
  loadingStatusMessage,
  onSendMessage,
  onConfirmProposal,
  onCancelProposal,
}: ChatWindowProps) {
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }

    container.scrollTo({
      top: container.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isLoading, loadingStatusMessage]);

  const hasUserMessages = messages.some((m) => m.sender === "patient");

  return (
    <section
      aria-label="ShifaCare AI Assistant"
      className="flex h-[560px] flex-col overflow-hidden rounded-2xl border border-[#E5EAF0] bg-white shadow-sm sm:h-[620px] lg:h-[calc(100vh-128px)] lg:min-h-[580px] lg:max-h-[780px]"
    >
      {/* Chat Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#E5EAF0] bg-white px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF2FA] text-[#24476A]">
            <Bot size={20} aria-hidden="true" />
            <span
              className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#2E9D70]"
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-[#172D49] sm:text-base">
              ShifaCare Assistant
            </h1>
            <p className="truncate text-xs text-[#718096]">
              Your personal appointment assistant
            </p>
          </div>
        </div>

        <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#2E9D70]/25 bg-[#2E9D70]/10 px-2.5 py-1 text-xs font-medium text-[#2E9D70]">
          <span
            className="h-2 w-2 rounded-full bg-[#2E9D70]"
            aria-hidden="true"
          />
          <span>Online</span>
        </div>
      </div>

      {/* Scrollable Conversation Area */}
      <div
        ref={messagesContainerRef}
        className="flex-1 space-y-5 overflow-y-auto bg-white px-4 py-5 sm:px-5"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF2FA] text-[#24476A]">
              <Bot size={24} aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-[#172D49]">
              Start a conversation with ShifaCare Assistant
            </h2>
            <p className="mt-1 max-w-md text-sm text-[#718096]">
              Ask to book a new visit, reschedule an existing appointment, or
              review your upcoming schedule.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onSendMessage(prompt)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#4B91C8]/35 bg-[#EAF2FA]/60 px-3.5 py-1.5 text-xs font-medium text-[#24476A] transition-colors hover:border-[#4B91C8] hover:bg-[#EAF2FA]"
                >
                  <Sparkles
                    size={13}
                    className="text-[#4B91C8]"
                    aria-hidden="true"
                  />
                  <span>{prompt}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <ChatMessage
                key={message.id}
                message={message}
                patientInitials={patientInitials}
                onConfirmProposal={onConfirmProposal}
                onCancelProposal={onCancelProposal}
                onSelectPrompt={onSendMessage}
                disablePrompts={isLoading}
              />
            ))}

            {/* Quick Hint Bar before first user message */}
            {!hasUserMessages && !isLoading ? (
              <div className="rounded-xl border border-dashed border-[#E5EAF0] bg-[#F7F9FC]/70 px-4 py-3 text-xs text-[#718096]">
                Select a quick prompt above or type your request below — for
                example,{" "}
                <span className="font-medium text-[#24476A]">
                  &ldquo;Book a dentist appointment with Dr. Kashif Mir&rdquo;
                </span>{" "}
                or{" "}
                <span className="font-medium text-[#24476A]">
                  &ldquo;Reschedule my appointment to Friday&rdquo;
                </span>
                .
              </div>
            ) : null}
          </>
        )}

        {isLoading ? (
          <TypingIndicator statusMessage={loadingStatusMessage} />
        ) : null}
      </div>

      {/* Chat Input */}
      <ChatInput onSend={onSendMessage} disabled={isLoading} />
    </section>
  );
}

export default ChatWindow;
