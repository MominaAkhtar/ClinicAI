import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { chatMessages } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { cancelPendingProposal } from "@/lib/clinic-engine";
import type { CancelProposalResponse } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CancelProposalSchema = z.object({
  proposalId: z.string().trim().min(1, "proposalId is required"),
});

const CANCELLED_MESSAGE =
  "Cancelled — no changes were made to your appointments.";

/**
 * POST /api/appointments/cancel-proposal
 * Discards a pending confirmation proposal without modifying any bookings,
 * and records the cancellation in `chat_messages`.
 */
export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { ok: false, message: "Please log in first." },
        { status: 401 }
      );
    }
    if (sessionUser.role !== "PATIENT") {
      return NextResponse.json(
        {
          ok: false,
          message: "Only patient accounts can cancel pending proposals.",
        },
        { status: 403 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      const payload: CancelProposalResponse = {
        ok: false,
        message: "Invalid JSON request body.",
      };
      return NextResponse.json(payload, { status: 400 });
    }

    const parsed = CancelProposalSchema.safeParse(rawBody);
    if (!parsed.success) {
      const payload: CancelProposalResponse = {
        ok: false,
        message: "A valid proposalId is required.",
      };
      return NextResponse.json(payload, { status: 400 });
    }

    const result = await cancelPendingProposal(
      parsed.data.proposalId,
      sessionUser.id
    );

    if (!result.ok) {
      const payload: CancelProposalResponse = {
        ok: false,
        message: "No matching pending proposal found to cancel.",
      };
      return NextResponse.json(payload, { status: 404 });
    }

    try {
      await db.insert(chatMessages).values({
        patientId: sessionUser.id,
        role: "assistant",
        content: CANCELLED_MESSAGE,
        proposalId: null,
      });
    } catch (dbErr) {
      console.error(
        "[api/appointments/cancel-proposal] Failed to log cancellation chat message:",
        dbErr
      );
    }

    const payload: CancelProposalResponse = {
      ok: true,
      message: CANCELLED_MESSAGE,
    };
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    console.error("[api/appointments/cancel-proposal] Unexpected error:", error);
    return NextResponse.json(
      {
        ok: false,
        message: "Unable to cancel the pending request right now. Please try again.",
      },
      { status: 500 }
    );
  }
}
