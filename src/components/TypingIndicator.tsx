import { Bot, Sparkles } from "lucide-react";

interface TypingIndicatorProps {
  statusMessage?: string;
}

export function TypingIndicator({
  statusMessage = "Understanding your request...",
}: TypingIndicatorProps) {
  return (
    <div
      className="flex items-start gap-3"
      role="status"
      aria-live="polite"
      aria-label={statusMessage}
    >
      {/* Assistant Avatar */}
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E5EAF0] bg-[#EAF2FA] text-[#24476A]"
        aria-hidden="true"
      >
        <Bot size={16} />
      </div>

      {/* Descriptive Status Bubble */}
      <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-[#E5EAF0] bg-[#F7F9FC] px-4 py-3 shadow-2xs sm:max-w-md">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1" aria-hidden="true">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#4B91C8] [animation-delay:-0.3s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#4B91C8] [animation-delay:-0.15s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#4B91C8]" />
          </div>
          <span className="text-xs font-medium text-[#24476A] sm:text-sm">
            {statusMessage}
          </span>
        </div>

        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#718096]">
          <Sparkles size={12} className="text-[#4B91C8]" aria-hidden="true" />
          <span>ShifaCare Assistant is reviewing clinic schedules</span>
        </div>
      </div>
    </div>
  );
}
