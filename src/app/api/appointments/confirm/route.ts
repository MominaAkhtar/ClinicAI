import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { chatMessages } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { executeProposal } from "@/lib/clinic-engine";
import type {
  AlternativeSlotDTO,
  AppointmentDTO,
  ConfirmProposalResponse,
  ProposalAction,
} from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ConfirmBodySchema = z.object({
  proposalId: z.string().trim().min(1, "proposalId is required"),
});

function formatSuccessMessage(
  action: ProposalAction,
  appointment: AppointmentDTO
): string {
  switch (action) {
    case "CREATE":
      return `Confirmed! Your appointment with ${appointment.doctorName} is booked for ${appointment.formattedStart}.`;
    case "RESCHEDULE":
      return `Confirmed! Your appointment with ${appointment.doctorName} has been moved to ${appointment.formattedStart}.`;
    case "CANCEL":
      return `Confirmed! Your appointment with ${appointment.doctorName} on ${appointment.formattedStart} has been cancelled.`;
  }
}

function formatSlotTakenChatMessage(
  baseMessage: string,
  alternatives?: AlternativeSlotDTO[]
): string {
  if (!alternatives || alternatives.length === 0) {
    return `${baseMessage} Please ask for another date or time and I will check the schedule for you.`;
  }
  const altList = alternatives.map((slot) => `- ${slot.formatted}`).join("\n");
  return `${baseMessage}\n\nHere are the nearest available slots:\n${altList}\n\nWould you like me to book one of these instead?`;
}

/**
 * POST /api/appointments/confirm
 * Executes a patient's confirmed pending proposal through Dev 1's backend engine
 * and appends a confirmation (or slot-taken) assistant message to `chat_messages`.
 */
export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { ok: false, code: "NOT_FOUND", message: "Please log in first." },
        { status: 401 }
      );
    }
    if (sessionUser.role !== "PATIENT") {
      return NextResponse.json(
        {
          ok: false,
          code: "NOT_FOUND",
          message: "Only patient accounts can confirm appointment proposals.",
        },
        { status: 403 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      const payload: ConfirmProposalResponse = {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "Invalid JSON request body.",
      };
      return NextResponse.json(payload, { status: 400 });
    }

    const parsed = ConfirmBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      const payload: ConfirmProposalResponse = {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "A valid proposalId is required.",
      };
      return NextResponse.json(payload, { status: 400 });
    }

    const result = await executeProposal(parsed.data.proposalId, sessionUser.id);

    if (result.ok) {
      const message = formatSuccessMessage(result.action, result.appointment);

      try {
        await db.insert(chatMessages).values({
          patientId: sessionUser.id,
          role: "assistant",
          content: message,
          proposalId: null,
        });
      } catch (dbErr) {
        console.error(
          "[api/appointments/confirm] Failed to log confirmation chat message:",
          dbErr
        );
      }

      const payload: ConfirmProposalResponse = {
        ok: true,
        appointment: result.appointment,
        action: result.action,
        message,
      };
      return NextResponse.json(payload, { status: 200 });
    }

    if (result.code === "SLOT_TAKEN") {
      const chatText = formatSlotTakenChatMessage(
        result.message,
        result.alternatives
      );

      try {
        await db.insert(chatMessages).values({
          patientId: sessionUser.id,
          role: "assistant",
          content: chatText,
          proposalId: null,
        });
      } catch (dbErr) {
        console.error(
          "[api/appointments/confirm] Failed to log slot-taken chat message:",
          dbErr
        );
      }

      const payload: ConfirmProposalResponse = {
        ok: false,
        code: "SLOT_TAKEN",
        message: result.message,
        alternatives: result.alternatives ?? [],
      };
      return NextResponse.json(payload, { status: 409 });
    }

    const status = result.code === "NOT_FOUND" ? 404 : 400;
    const payload: ConfirmProposalResponse = {
      ok: false,
      code: result.code,
      message: result.message,
      alternatives: result.alternatives,
    };
    return NextResponse.json(payload, { status });
  } catch (error) {
    console.error("[api/appointments/confirm] Unexpected error:", error);
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_SLOT",
        message: "Unable to confirm your appointment right now. Please try again.",
      },
      { status: 500 }
    );
  }
}
