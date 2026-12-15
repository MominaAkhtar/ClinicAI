import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  getActivePendingProposal,
  getClinicDateString,
  getPatientAppointments,
} from "@/lib/clinic-engine";
import type { MyAppointmentsResponse } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/appointments/mine
 * Returns the logged-in patient's appointments, any active PENDING proposal,
 * and the current clinic date string (driven by CLINIC_TODAY).
 */
export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { error: "Please log in to view your appointments." },
        { status: 401 }
      );
    }
    if (sessionUser.role !== "PATIENT") {
      return NextResponse.json(
        { error: "Only patient accounts can view patient appointments." },
        { status: 403 }
      );
    }

    const [appointments, activeProposal] = await Promise.all([
      getPatientAppointments(sessionUser.id),
      getActivePendingProposal(sessionUser.id),
    ]);

    const payload: MyAppointmentsResponse = {
      appointments,
      activeProposal:
        activeProposal && activeProposal.status === "PENDING"
          ? activeProposal
          : null,
      clinicToday: getClinicDateString(),
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    console.error("[api/appointments/mine] Failed to load appointments:", error);
    return NextResponse.json(
      { error: "Unable to load your appointments right now. Please try again." },
      { status: 500 }
    );
  }
}
