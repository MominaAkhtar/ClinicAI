"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  MessageSquareHeart,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import ProposalCard, { type PendingProposal } from "./ProposalCard";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
}

export interface ChatPanelProps {
  patientName: string;
  onAppointmentsChanged: () => void;
}

const EXAMPLE_PROMPTS = [
  "Move my appointment from day after tomorrow to Friday",
  "Book dentist on Wednesday at 4 PM",
  "Parson busy hoon, Friday kar do",
] as const;

type FeedbackBanner =
  | { kind: "success"; text: string }
  | { kind: "warning"; text: string }
  | { kind: "neutral"; text: string }
  | null;

function describeToolCall(toolName: string, args?: Record<string, unknown>): string {
  const normalized = toolName.toLowerCase();
  const doctor =
    typeof args?.doctorName === "string"
      ? args.doctorName
      : typeof args?.doctor === "string"
        ? args.doctor
        : "";
  const date = typeof args?.date === "string" ? args.date : "";

  if (normalized.includes("avail") || normalized.includes("slot")) {
    if (doctor && date) {
      return `Checking ${doctor}'s availability on ${date}...`;
    }
    if (doctor) {
      return `Checking ${doctor}'s available slots...`;
    }
    if (date) {
      return `Checking clinic availability on ${date}...`;
    }
    return "Checking doctor availability and open slots...";
  }

  if (
    normalized.includes("appointment") &&
    (normalized.includes("get") ||
      normalized.includes("list") ||
      normalized.includes("mine") ||
      normalized.includes("fetch"))
  ) {
    return "Checking your current appointments...";
  }

  if (normalized.includes("propos") || normalized.includes("resched") || normalized.includes("book")) {
    return "Verifying slot and preparing your confirmation details...";
  }

  if (normalized.includes("cancel")) {
    return "Checking appointment details for cancellation...";
  }

  if (normalized.includes("doctor")) {
    return "Looking up ShifaCare clinic doctors and hours...";
  }

  return "Checking clinic schedule and preparing your response...";
}

function extractProposal(obj: Record<string, unknown>): PendingProposal | null {
  const candidate =
    obj.proposal ?? obj.pendingProposal ?? obj.activeProposal ?? obj.data;
  if (
    candidate &&
    typeof candidate === "object" &&
    "id" in candidate &&
    typeof (candidate as { id?: unknown }).id === "string"
  ) {
    return candidate as PendingProposal;
  }
  return null;
}

export default function ChatPanel({
  patientName,
  onAppointmentsChanged,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pendingProposal, setPendingProposal] =
    useState<PendingProposal | null>(null);
  const [input, setInput] = useState("");
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [streamingContent, setStreamingContent] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [banner, setBanner] = useState<FeedbackBanner>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingContent, statusMessage, pendingProposal, scrollToBottom]);

  const loadHistory = useCallback(async () => {
    try {
      const response = await fetch("/api/chat/history", { cache: "no-store" });
      if (!response.ok) return;

      const data = (await response.json().catch(() => ({}))) as {
        messages?: Array<{
          id?: string;
          role?: string;
          content?: string;
          createdAt?: string;
        }>;
        pendingProposal?: PendingProposal | null;
        proposal?: PendingProposal | null;
        activeProposal?: PendingProposal | null;
      };

      if (Array.isArray(data.messages)) {
        const mapped: ChatMessage[] = data.messages
          .filter(
            (m) =>
              (m.role === "user" || m.role === "assistant") &&
              typeof m.content === "string"
          )
          .map((m, idx) => ({
            id: m.id || `hist-${idx}`,
            role: m.role as "user" | "assistant",
            content: m.content as string,
            createdAt: m.createdAt,
          }));
        setMessages(mapped);
      }

      const active =
        data.pendingProposal ?? data.proposal ?? data.activeProposal ?? null;
      setPendingProposal(
        active && (!active.status || active.status.toUpperCase() === "PENDING")
          ? active
          : null
      );
    } catch {
      // Non-fatal if history endpoint is unavailable initially
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function initHistory() {
      try {
        const response = await fetch("/api/chat/history", {
          cache: "no-store",
        });
        if (!response.ok || cancelled) return;

        const data = (await response.json().catch(() => ({}))) as {
          messages?: Array<{
            id?: string;
            role?: string;
            content?: string;
            createdAt?: string;
          }>;
          pendingProposal?: PendingProposal | null;
          proposal?: PendingProposal | null;
          activeProposal?: PendingProposal | null;
        };

        if (cancelled) return;

        if (Array.isArray(data.messages)) {
          const mapped: ChatMessage[] = data.messages
            .filter(
              (m) =>
                (m.role === "user" || m.role === "assistant") &&
                typeof m.content === "string"
            )
            .map((m, idx) => ({
              id: m.id || `hist-${idx}`,
              role: m.role as "user" | "assistant",
              content: m.content as string,
              createdAt: m.createdAt,
            }));
          setMessages(mapped);
        }

        const active =
          data.pendingProposal ?? data.proposal ?? data.activeProposal ?? null;
        setPendingProposal(
          active && (!active.status || active.status.toUpperCase() === "PENDING")
            ? active
            : null
        );
      } catch {
        // Non-fatal if history endpoint is unavailable initially
      } finally {
        if (!cancelled) {
          setIsLoadingHistory(false);
        }
      }
    }
    void initHistory();
    return () => {
      cancelled = true;
    };
  }, []);

  const sendMessageText = useCallback(
    async (rawText: string, options?: { isRetry?: boolean }) => {
      const trimmed = rawText.trim();
      if (!trimmed || isStreaming) return;

      setChatError(null);
      setLastFailedPrompt(null);
      setBanner(null);

      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        content: trimmed,
      };

      const nextMessages = options?.isRetry
        ? messages
        : [...messages, userMessage];

      if (!options?.isRetry) {
        setMessages(nextMessages);
        setInput("");
      }

      setIsStreaming(true);
      setStreamingContent("");
      setStatusMessage("Checking your clinic records and request...");

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: trimmed,
            messages: nextMessages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
          }),
        });

        if (!response.ok) {
          const errBody = (await response.json().catch(() => ({}))) as {
            error?: string;
            message?: string;
          };
          throw new Error(
            errBody.error ||
              errBody.message ||
              `Assistant request failed (${response.status}).`
          );
        }

        const contentType = response.headers.get("content-type") || "";
        let accumulatedText = "";
        let detectedProposal: PendingProposal | null | undefined = undefined;
        let streamError: string | null = null;

        if (contentType.includes("application/json")) {
          const json = (await response.json()) as Record<string, unknown>;
          if (typeof json.status === "string") {
            setStatusMessage(json.status);
          }
          accumulatedText =
            (typeof json.reply === "string" && json.reply) ||
            (typeof json.text === "string" && json.text) ||
            (typeof json.content === "string" && json.content) ||
            (typeof json.message === "string" && json.message) ||
            "";
          const prop = extractProposal(json);
          if (prop) detectedProposal = prop;
        } else if (response.body) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";

          const processLine = (rawLine: string) => {
            const line = rawLine.trim();
            if (!line) return;

            // 1. SSE lines: "data: {...}" or "data: [DONE]"
            if (line.startsWith("data:")) {
              const payload = line.slice(5).trim();
              if (!payload || payload === "[DONE]") return;
              try {
                const evt = JSON.parse(payload) as Record<string, unknown>;
                handleParsedEvent(evt);
              } catch {
                // Ignore malformed partial SSE frames
              }
              return;
            }

            // 2. Vercel AI SDK Data Stream v1 prefix lines (0:"...", 2:[...], 9:{...}, 3:"...")
            const aiSdkMatch = /^([0-9a-z]):(.*)$/.exec(line);
            if (aiSdkMatch) {
              const prefix = aiSdkMatch[1];
              const rest = aiSdkMatch[2];
              try {
                const parsed = JSON.parse(rest);
                if (prefix === "0" && typeof parsed === "string") {
                  accumulatedText += parsed;
                  setStreamingContent(accumulatedText);
                } else if (prefix === "2" && Array.isArray(parsed)) {
                  for (const item of parsed) {
                    if (item && typeof item === "object") {
                      handleParsedEvent(item as Record<string, unknown>);
                    }
                  }
                } else if (
                  prefix === "9" &&
                  parsed &&
                  typeof parsed === "object"
                ) {
                  const tc = parsed as {
                    toolName?: string;
                    args?: Record<string, unknown>;
                  };
                  if (tc.toolName) {
                    setStatusMessage(describeToolCall(tc.toolName, tc.args));
                  }
                } else if (prefix === "3" && typeof parsed === "string") {
                  streamError = parsed;
                }
              } catch {
                // Ignore non-JSON prefixed chunk
              }
              return;
            }

            // 3. Raw NDJSON object lines
            if (line.startsWith("{")) {
              try {
                const evt = JSON.parse(line) as Record<string, unknown>;
                handleParsedEvent(evt);
              } catch {
                // Ignore partial JSON
              }
            }
          };

          const handleParsedEvent = (evt: Record<string, unknown>) => {
            const evtType = typeof evt.type === "string" ? evt.type : "";

            if (
              evtType === "status" ||
              evtType === "progress" ||
              evtType === "data-status"
            ) {
              const msg =
                (typeof evt.message === "string" && evt.message) ||
                (typeof evt.status === "string" && evt.status) ||
                (typeof evt.text === "string" && evt.text) ||
                (evt.data &&
                typeof evt.data === "object" &&
                typeof (evt.data as { message?: unknown }).message === "string"
                  ? (evt.data as { message: string }).message
                  : "");
              if (msg) setStatusMessage(msg);
              return;
            }

            if (
              evtType === "tool-input-start" ||
              evtType === "tool-input-available" ||
              evtType === "tool-call"
            ) {
              const toolName =
                (typeof evt.toolName === "string" && evt.toolName) || "";
              const args =
                (evt.input && typeof evt.input === "object"
                  ? (evt.input as Record<string, unknown>)
                  : evt.args && typeof evt.args === "object"
                    ? (evt.args as Record<string, unknown>)
                    : undefined);
              if (typeof evt.statusMessage === "string" && evt.statusMessage) {
                setStatusMessage(evt.statusMessage);
              } else if (toolName) {
                setStatusMessage(describeToolCall(toolName, args));
              }
              return;
            }

            if (
              evtType === "text-delta" ||
              evtType === "delta" ||
              evtType === "token"
            ) {
              const chunk =
                (typeof evt.delta === "string" && evt.delta) ||
                (typeof evt.textDelta === "string" && evt.textDelta) ||
                (typeof evt.content === "string" && evt.content) ||
                (typeof evt.text === "string" && evt.text) ||
                "";
              if (chunk) {
                accumulatedText += chunk;
                setStreamingContent(accumulatedText);
              }
              return;
            }

            if (evtType === "text" || evtType === "message") {
              const full =
                (typeof evt.text === "string" && evt.text) ||
                (typeof evt.content === "string" && evt.content) ||
                "";
              if (full) {
                accumulatedText = full;
                setStreamingContent(accumulatedText);
              }
            }

            if (
              evtType === "proposal" ||
              evtType === "data-proposal" ||
              evt.proposal !== undefined ||
              evt.pendingProposal !== undefined
            ) {
              const prop = extractProposal(evt);
              if (prop) {
                detectedProposal = prop;
              } else if (evt.proposal === null || evt.pendingProposal === null) {
                detectedProposal = null;
              }
            }

            if (evtType === "done" || evtType === "finish") {
              if (typeof evt.text === "string" && evt.text && !accumulatedText) {
                accumulatedText = evt.text;
                setStreamingContent(accumulatedText);
              }
              const prop = extractProposal(evt);
              if (prop) detectedProposal = prop;
            }

            if (evtType === "error") {
              streamError =
                (typeof evt.errorText === "string" && evt.errorText) ||
                (typeof evt.error === "string" && evt.error) ||
                (typeof evt.message === "string" && evt.message) ||
                "An error occurred while generating a response.";
            }
          };

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() ?? "";
            for (const line of lines) {
              processLine(line);
            }
          }
          if (buffer.trim()) {
            processLine(buffer);
          }
        }

        if (streamError) {
          throw new Error(streamError);
        }

        if (accumulatedText.trim()) {
          setMessages((prev) => [
            ...prev,
            {
              id: `assistant-${Date.now()}`,
              role: "assistant",
              content: accumulatedText,
            },
          ]);
        }

        if (detectedProposal !== undefined) {
          setPendingProposal(detectedProposal);
        } else {
          // Sync with server history in case proposal or text-based Yes/No mutated state
          await loadHistory();
        }

        // Always refresh My Appointments when stream completes (covers text-based "Yes"/"No" confirmations too)
        onAppointmentsChanged();
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Unable to complete your request. Please try again.";
        setChatError(message);
        setLastFailedPrompt(trimmed);
      } finally {
        setIsStreaming(false);
        setStatusMessage(null);
        setStreamingContent("");
      }
    },
    [isStreaming, loadHistory, messages, onAppointmentsChanged]
  );

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void sendMessageText(input);
  }

  return (
    <section
      className="flex h-[calc(100vh-11rem)] min-h-[540px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      aria-label="Clinic Assistant Chat"
    >
      {/* Chat Header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <MessageSquareHeart className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              ShifaCare Booking Assistant
            </h2>
            <p className="text-xs text-slate-500">
              English &amp; Roman Urdu supported &bull; Signed in as {patientName}
            </p>
          </div>
        </div>
      </div>

      {/* Scrollable Message Area */}
      <div className="flex-1 overflow-y-auto bg-slate-50/50 px-4 py-5 sm:px-6">
        {isLoadingHistory ? (
          <div className="flex h-full items-center justify-center">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <span className="h-4 w-4 rounded-full border-2 border-teal-700 border-t-transparent animate-spin" />
              <span>Restoring your conversation...</span>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Feedback Banners (Confirm / Conflict / Cancel) */}
            {banner && (
              <div
                role="status"
                className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs sm:text-sm ${
                  banner.kind === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : banner.kind === "warning"
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : "border-slate-200 bg-slate-100 text-slate-700"
                }`}
              >
                {banner.kind === "success" ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                ) : banner.kind === "warning" ? (
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                ) : null}
                <span>{banner.text}</span>
              </div>
            )}

            {/* Welcome Empty State */}
            {messages.length === 0 && !isStreaming && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                <div className="flex items-center gap-2 text-teal-700">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Welcome, {patientName}
                  </span>
                </div>
                <h3 className="mt-2 text-base font-semibold text-slate-900">
                  How can we help with your appointment today?
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Type naturally in <strong>English</strong> or{" "}
                  <strong>Roman Urdu</strong> to book a new visit, reschedule an
                  existing appointment, or check doctor availability.
                </p>

                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Try asking
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {EXAMPLE_PROMPTS.map((example) => (
                      <button
                        key={example}
                        type="button"
                        onClick={() => void sendMessageText(example)}
                        className="rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-left text-xs font-medium text-teal-900 transition hover:border-teal-300 hover:bg-teal-100/70"
                      >
                        &ldquo;{example}&rdquo;
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Message History */}
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs sm:max-w-[78%] ${
                      isUser
                        ? "rounded-br-md bg-teal-700 text-white"
                        : "rounded-bl-md border border-slate-200 bg-white text-slate-800"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                </div>
              );
            })}

            {/* Live Streaming Assistant Bubble + Descriptive Status Pill */}
            {isStreaming && (
              <div className="flex justify-start">
                <div className="max-w-[85%] space-y-2 rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-xs sm:max-w-[78%]">
                  <div
                    className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800"
                    data-testid="chat-status-pill"
                  >
                    <span className="h-2 w-2 rounded-full bg-teal-600 animate-ping" />
                    <span>
                      {statusMessage ||
                        "Checking clinic schedule and preparing your response..."}
                    </span>
                  </div>

                  {streamingContent && (
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {streamingContent}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Inline Two-Step Confirmation Card */}
            {pendingProposal && !isStreaming && (
              <div className="max-w-xl">
                <ProposalCard
                  proposal={pendingProposal}
                  onConfirmed={(msg) => {
                    setPendingProposal(null);
                    setBanner({ kind: "success", text: msg });
                    onAppointmentsChanged();
                    void loadHistory();
                  }}
                  onCancelled={(msg) => {
                    setPendingProposal(null);
                    setBanner({ kind: "neutral", text: msg });
                  }}
                  onConflict={(msg) => {
                    setPendingProposal(null);
                    setBanner({ kind: "warning", text: msg });
                    void loadHistory();
                  }}
                />
              </div>
            )}

            {/* Error Alert with Retry */}
            {chatError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                    aria-hidden="true"
                  />
                  <span>{chatError}</span>
                </div>
                {lastFailedPrompt && (
                  <button
                    type="button"
                    onClick={() =>
                      void sendMessageText(lastFailedPrompt, { isRetry: true })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Sticky Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-200 bg-white px-4 py-3 sm:px-5"
      >
        <div className="flex items-center gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isStreaming}
            placeholder="Type in English or Roman Urdu (e.g., Move my appointment to Friday)..."
            className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 disabled:cursor-not-allowed disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>
    </section>
  );
}
