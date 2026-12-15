import { NextResponse } from "next/server";
import {
  getClinicDateString,
  getClinicDisplayDate,
  getSessionUser,
} from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({
    user,
    clinicDate: getClinicDisplayDate(),
    clinicToday: getClinicDateString(),
  });
}
