import { NextResponse } from "next/server";
import { stepCountIs, streamText, type ModelMessage } from "ai";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { chatMessages } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { getActivePendingProposal } from "@/lib/clinic-engine";
import { buildClinicSystemPrompt } from "@/lib/ai-prompt";
import {
  AI_UNAVAILABLE_MESSAGE,
  getProviderCandidates,
  isRetryableProviderError,
} from "@/lib/ai-provider";
import {
  createClinicTools,
  getToolProgressLabel,
  type TurnState,
} from "@/lib/ai-tools";
import type { ChatStreamEvent, ClinicToolName } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ChatBodySchema = z.union([
  z.object({
    message: z.string().trim().min(1, "Message cannot be empty").max(2000),
  }),
  z.object({
    messages: z
      .array(
        z.object({
          role: z.enum(["user", "assistant"]),
          content: z.string(),
        })
      )
      .min(1),
  }),
]);

function extractUserMessage(body: z.infer<typeof ChatBodySchema>): string {
  if ("message" in body) {
    return body.message;
  }
  const lastUser = [...body.messages]
    .reverse()
    .find((m) => m.role === "user" && m.content.trim().length > 0);
  return lastUser?.content.trim() ?? "";
}

function encodeEvent(event: ChatStreamEvent): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify(event)}\n`);
}

/**
 * POST /api/chat
 * Authenticates the logged-in PATIENT, persists chat history in PostgreSQL,
 * runs Gemini (primary) -> Groq (fallback) with clinic backend tools,
 * and streams NDJSON `ChatStreamEvent` lines to the client.
 */
export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { error: "Please log in to use the clinic assistant." },
        { status: 401 }
      );
    }
    if (sessionUser.role !== "PATIENT") {
      return NextResponse.json(
        { error: "Only patient accounts can use the booking chat assistant." },
        { status: 403 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsed = ChatBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a message before sending." },
        { status: 400 }
      );
    }

    const userText = extractUserMessage(parsed.data);
    if (!userText) {
      return NextResponse.json(
        { error: "Message cannot be empty." },
        { status: 400 }
      );
    }

    // 1. Persist the incoming user message immediately
    await db.insert(chatMessages).values({
      patientId: sessionUser.id,
      role: "user",
      content: userText,
      proposalId: null,
    });

    // 2. Load the last 20 messages for this patient + any active PENDING proposal
    const recentRows = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.patientId, sessionUser.id))
      .orderBy(desc(chatMessages.createdAt))
      .limit(20);

    const chronologicalHistory: ModelMessage[] = recentRows
      .reverse()
      .map((row) => ({
        role: row.role === "assistant" ? "assistant" : "user",
        content: row.content,
      }));

    const activeProposal = await getActivePendingProposal(sessionUser.id);
    const systemPrompt = buildClinicSystemPrompt({
      patientName: sessionUser.name,
      activeProposal,
    });

    const candidates = getProviderCandidates();
    if (candidates.length === 0) {
      return NextResponse.json(
        { error: AI_UNAVAILABLE_MESSAGE },
        { status: 503 }
      );
    }

    // 3. Stream NDJSON events with Gemini -> Groq automatic fallback
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const emit = (event: ChatStreamEvent) => {
          controller.enqueue(encodeEvent(event));
        };

        let fullText = "";
        let turnState: TurnState = {
          proposalCreatedThisTurn: false,
          latestProposal: null,
          confirmedUpdate: null,
        };
        let succeeded = false;

        for (let i = 0; i < candidates.length; i++) {
          const candidate = candidates[i];
          const hasFallback = i < candidates.length - 1;

          // Fresh turn state per provider attempt
          fullText = "";
          turnState = {
            proposalCreatedThisTurn: false,
            latestProposal: null,
            confirmedUpdate: null,
          };

          try {
            const tools = createClinicTools(sessionUser, turnState);

            // NOTE: Uses Vercel AI SDK v5+ `stopWhen: stepCountIs(5)`.
            // If your repo pins `ai` v4, replace `stopWhen: stepCountIs(5)` with `maxSteps: 5`.
            const result = streamText({
              model: candidate.model,
              system: systemPrompt,
              messages: chronologicalHistory,
              tools,
              stopWhen: stepCountIs(5),
              temperature: 0.2,
            });

            for await (const part of result.fullStream) {
              if (part.type === "tool-call") {
                const toolArgs =
                  "input" in part
                    ? (part.input as Record<string, unknown> | undefined)
                    : ("args" in part
                        ? (part.args as Record<string, unknown> | undefined)
                        : undefined);
                const label = getToolProgressLabel(part.toolName, toolArgs);
                emit({
                  type: "status",
                  label,
                  toolName: part.toolName as ClinicToolName,
                });
              } else if (part.type === "text-delta") {
                const delta =
                  "text" in part
                    ? String(part.text)
                    : "textDelta" in part
                      ? String((part as { textDelta: string }).textDelta)
                      : "";
                if (delta) {
                  fullText += delta;
                  emit({ type: "text", delta });
                }
              } else if (part.type === "error") {
                throw part.error;
              }
            }

            succeeded = true;
            break;
          } catch (error) {
            console.error(
              `[api/chat] Provider ${candidate.name} (${candidate.modelId}) failed:`,
              error instanceof Error ? error.message : error
            );

            // Only fail over if we haven't already streamed partial text to the UI
            if (
              hasFallback &&
              fullText.length === 0 &&
              isRetryableProviderError(error)
            ) {
              console.warn(
                `[api/chat] Failing over to ${candidates[i + 1].name}...`
              );
              continue;
            }
            break;
          }
        }

        if (!succeeded) {
          emit({ type: "error", message: AI_UNAVAILABLE_MESSAGE });
          controller.close();
          return;
        }

        const finalContent =
          fullText.trim() ||
          (turnState.latestProposal
            ? "Please review and confirm your appointment details below."
            : "I'm sorry, I couldn't generate a response. Please try again.");

        if (turnState.latestProposal) {
          emit({ type: "proposal", proposal: turnState.latestProposal });
        }

        if (turnState.confirmedUpdate) {
          emit({
            type: "appointments_updated",
            action: turnState.confirmedUpdate.action,
            appointment: turnState.confirmedUpdate.appointment,
          });
        }

        // 4. Persist final assistant message + optional proposalId
        let savedMessageId = crypto.randomUUID();
        try {
          const inserted = await db
            .insert(chatMessages)
            .values({
              patientId: sessionUser.id,
              role: "assistant",
              content: finalContent,
              proposalId: turnState.latestProposal?.id ?? null,
            })
            .returning({ id: chatMessages.id });

          if (inserted[0]?.id) {
            savedMessageId = inserted[0].id;
          }
        } catch (dbErr) {
          console.error("[api/chat] Failed to persist assistant message:", dbErr);
        }

        emit({
          type: "done",
          messageId: savedMessageId,
          content: finalContent,
          proposal: turnState.latestProposal,
        });

        controller.close();
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (error) {
    console.error("[api/chat] Unexpected error:", error);
    return NextResponse.json(
      { error: AI_UNAVAILABLE_MESSAGE },
      { status: 500 }
    );
  }
}
