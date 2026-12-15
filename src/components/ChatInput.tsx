"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Send } from "lucide-react";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function ChatInput({
  onSend,
  disabled = false,
  placeholder = "Ask to book, reschedule, or check an appointment...",
}: ChatInputProps) {
  const [text, setText] = useState("");
  const canSend = text.trim().length > 0 && !disabled;

  const submitMessage = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitMessage();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submitMessage();
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="border-t border-[#E5EAF0] bg-white p-3 sm:p-4"
    >
      <div className="flex items-end gap-2 rounded-2xl border border-[#E5EAF0] bg-[#F7F9FC] p-2 transition-colors focus-within:border-[#4B91C8] focus-within:bg-white focus-within:ring-3 focus-within:ring-[#4B91C8]/12">
        <label htmlFor="chat-message-input" className="sr-only">
          Message ShifaCare Assistant
        </label>
        <textarea
          id="chat-message-input"
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-[#263445] placeholder:text-[#718096] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send message"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#24476A] text-white shadow-2xs transition-colors hover:bg-[#172D49] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B91C8] disabled:cursor-not-allowed disabled:bg-[#E5EAF0] disabled:text-[#718096]"
        >
          <Send size={17} aria-hidden="true" />
        </button>
      </div>
      <p className="mt-1.5 px-1 text-[11px] text-[#718096]">
        Press <span className="font-medium text-[#263445]">Enter</span> to send
        · <span className="font-medium text-[#263445]">Shift + Enter</span> for
        new line
      </p>
    </form>
  );
}
