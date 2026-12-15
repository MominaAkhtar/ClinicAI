import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { chatMessages } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { getActivePendingProposal } from "@/lib/clinic-engine";
import type { ChatHistoryResponse, ChatMessageDTO } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/chat/history
 * Returns saved chat messages for the logged-in patient in chronological order,
 * hydrating any active PENDING proposal card.
 */
export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { error: "Please log in to view your chat history." },
        { status: 401 }
      );
    }
    if (sessionUser.role !== "PATIENT") {
      return NextResponse.json(
        { error: "Only patient accounts can view patient chat history." },
        { status: 403 }
      );
    }

    const [rows, activeProposal] = await Promise.all([
      db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.patientId, sessionUser.id))
        .orderBy(asc(chatMessages.createdAt)),
      getActivePendingProposal(sessionUser.id),
    ]);

    const pendingProposal =
      activeProposal && activeProposal.status === "PENDING"
        ? activeProposal
        : null;

    const messages: ChatMessageDTO[] = rows.map((row) => ({
      id: row.id,
      role: row.role === "assistant" ? "assistant" : "user",
      content: row.content,
      proposal:
        pendingProposal && row.proposalId === pendingProposal.id
          ? pendingProposal
          : null,
      createdAt:
        row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : String(row.createdAt),
    }));

    const payload: ChatHistoryResponse = {
      messages,
      activeProposal: pendingProposal,
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    console.error("[api/chat/history] Failed to load chat history:", error);
    return NextResponse.json(
      { error: "Unable to load chat history right now. Please refresh." },
      { status: 500 }
    );
  }
}
