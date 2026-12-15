import assert from "node:assert/strict";
import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { db, getPool } from "../src/db";
import { appointments, changeLogs, pendingProposals, users } from "../src/db/schema";
import { resetDemoData } from "../src/db/seed";
import {
  cancelPendingProposal,
  createPendingProposal,
  executeProposal,
  getActivePendingProposal,
  getAllAppointmentsWithLogs,
  getDoctorAppointments,
  getDoctorSlotsForDate,
  getPatientAppointments,
  listDoctors,
  resolveDoctor,
} from "../src/lib/clinic-engine";
import {
  buildKarachiIso,
  formatClinicDate,
  formatClinicDateTime,
  formatShortClinicDateTime,
  getClinicDateString,
  getClinicDisplayDate,
  getKarachiWeekday,
} from "../src/lib/clinic-time";

config({ path: ".env.local" });
config();

function getPgErrorCode(err: unknown): string | undefined {
  let current: unknown = err;
  for (let i = 0; i < 5 && current; i += 1) {
    if (typeof current === "object" && current !== null) {
      const code = (current as { code?: unknown }).code;
      if (typeof code === "string") return code;
      current = (current as { cause?: unknown }).cause;
    } else {
      break;
    }
  }
  return undefined;
}

async function main() {
  console.log("=== ShifaCare Dev 1 Verification ===");

  // 0. Clinic time formatting checks
  assert.equal(getClinicDateString(), "2026-12-15");
  assert.equal(getClinicDisplayDate(), "Tue 15 Dec 2026");
  assert.equal(
    buildKarachiIso("2026-12-18", "11:00"),
    "2026-12-18T11:00:00+05:00"
  );
  assert.equal(getKarachiWeekday("2026-12-15"), 2); // Tuesday
  assert.equal(getKarachiWeekday("2026-12-19"), 6); // Saturday
  assert.equal(
    formatClinicDateTime("2026-12-18T11:00:00+05:00"),
    "Friday 18 December 2026 at 11:00"
  );
  assert.equal(formatClinicDate("2026-12-18"), "Friday 18 December 2026");
  assert.equal(
    formatShortClinicDateTime("2026-12-17T11:00:00+05:00"),
    "Thu 17 Dec 2026, 11:00"
  );
  console.log("[PASS] clinic-time formatting rules");

  // 1. Reset demo data and assert exact seed state
  const seedSummary = await resetDemoData();
  assert.equal(seedSummary.usersCount, 8);
  assert.equal(seedSummary.doctorsCount, 3);
  assert.equal(seedSummary.appointmentsCount, 3);

  const allBooked = await db
    .select()
    .from(appointments)
    .where(eq(appointments.status, "BOOKED"));
  assert.equal(allBooked.length, 3, "Expected exactly 3 BOOKED appointments");

  const allUsers = await db.select().from(users);
  const byEmail = new Map(allUsers.map((u) => [u.email, u]));
  const bilal = byEmail.get("bilal@shifacare.example");
  const usama = byEmail.get("usama@shifacare.example");
  const rabia = byEmail.get("rabia@shifacare.example");
  const hira = byEmail.get("hira@shifacare.example");
  const nadiaUser = byEmail.get("nadia@shifacare.example");
  assert.ok(bilal && usama && rabia && hira && nadiaUser);

  const bilalAppts = await getPatientAppointments(bilal.id);
  const usamaAppts = await getPatientAppointments(usama.id);
  const rabiaAppts = await getPatientAppointments(rabia.id);
  const hiraAppts = await getPatientAppointments(hira.id);

  assert.equal(bilalAppts.length, 1);
  assert.equal(bilalAppts[0].doctorName, "Dr. Nadia Rehman");
  assert.equal(bilalAppts[0].startTime, "2026-12-17T11:00:00+05:00");

  assert.equal(usamaAppts.length, 1);
  assert.equal(usamaAppts[0].doctorName, "Dr. Kashif Mir");
  assert.equal(usamaAppts[0].startTime, "2026-12-16T16:00:00+05:00");

  assert.equal(rabiaAppts.length, 1);
  assert.equal(rabiaAppts[0].doctorName, "Dr. Amna Farooq");
  assert.equal(rabiaAppts[0].startTime, "2026-12-17T11:00:00+05:00");

  assert.equal(hiraAppts.length, 0);
  console.log("[PASS] resetDemoData() exact 3 seeded appointments + Hira = 0");

  // Resolve doctors check
  const docs = await listDoctors();
  assert.equal(docs.length, 3);
  const nadiaDoc = await resolveDoctor("gp");
  const kashifDoc = await resolveDoctor("daant");
  const amnaDoc = await resolveDoctor("bacha");
  assert.equal(nadiaDoc?.name, "Dr. Nadia Rehman");
  assert.equal(kashifDoc?.name, "Dr. Kashif Mir");
  assert.equal(amnaDoc?.name, "Dr. Amna Farooq");
  assert.ok(nadiaDoc && kashifDoc && amnaDoc);
  console.log("[PASS] resolveDoctor() fuzzy keyword matching");

  // 2. Test Bilal rescheduling Thu 17 Dec 11:00 -> Fri 18 Dec 11:00
  const bilalProposalRes = await createPendingProposal({
    patientId: bilal.id,
    action: "RESCHEDULE",
    doctorId: nadiaDoc.id,
    appointmentId: bilalAppts[0].id,
    newStartIso: "2026-12-18T11:00:00+05:00",
  });
  assert.equal(bilalProposalRes.ok, true);
  if (!bilalProposalRes.ok) throw new Error("Expected proposal to succeed");

  // Verify DB unchanged before confirmation
  const bilalBeforeConfirm = await getPatientAppointments(bilal.id);
  assert.equal(bilalBeforeConfirm[0].startTime, "2026-12-17T11:00:00+05:00");
  const activeProposal = await getActivePendingProposal(bilal.id);
  assert.equal(activeProposal?.id, bilalProposalRes.proposal.id);

  // Confirm proposal
  const execRes = await executeProposal(bilalProposalRes.proposal.id, bilal.id);
  assert.equal(execRes.ok, true);
  if (!execRes.ok) throw new Error("Expected executeProposal to succeed");
  assert.equal(execRes.action, "RESCHEDULE");
  assert.equal(execRes.appointment.startTime, "2026-12-18T11:00:00+05:00");

  // Thu 17 Dec 11:00 is free again
  const thuSlots = await getDoctorSlotsForDate(nadiaDoc.id, "2026-12-17");
  assert.equal(thuSlots.open, true);
  assert.ok(thuSlots.availableSlots.includes("11:00"));
  assert.ok(!thuSlots.bookedSlots.includes("11:00"));

  // ChangeLog has RESCHEDULED entry
  const logs = await db
    .select()
    .from(changeLogs)
    .where(eq(changeLogs.appointmentId, bilalAppts[0].id));
  assert.equal(logs.length, 1);
  assert.equal(logs[0].action, "RESCHEDULED");
  assert.equal(logs[0].performedByName, "Bilal Hassan");
  assert.equal(logs[0].performedByRole, "patient");
  console.log("[PASS] Reschedule proposal -> confirm -> Thu slot freed -> ChangeLog recorded");

  // 3. Test double-booking prevention + concurrent race + raw 23505
  const hiraBlocked = await createPendingProposal({
    patientId: hira.id,
    action: "CREATE",
    doctorId: nadiaDoc.id,
    newStartIso: "2026-12-18T11:00:00+05:00",
    reason: "Fever",
  });
  assert.equal(hiraBlocked.ok, false);
  if (hiraBlocked.ok) throw new Error("Expected Hira slot proposal to fail");
  assert.equal(hiraBlocked.code, "SLOT_TAKEN");
  assert.ok((hiraBlocked.alternatives?.length ?? 0) > 0);

  // Raw concurrent INSERT triggers Postgres 23505
  let raw23505Hit = false;
  try {
    await db.insert(appointments).values({
      doctorId: nadiaDoc.id,
      patientId: hira.id,
      startTime: new Date("2026-12-18T11:00:00+05:00"),
      status: "BOOKED",
      reason: "Raw double-book test",
    });
  } catch (err) {
    assert.equal(getPgErrorCode(err), "23505");
    raw23505Hit = true;
  }
  assert.equal(raw23505Hit, true, "Partial unique index must throw 23505");

  // Concurrent executeProposal race on open slot Fri 18 Dec 11:30
  const hiraProp = await createPendingProposal({
    patientId: hira.id,
    action: "CREATE",
    doctorId: nadiaDoc.id,
    newStartIso: "2026-12-18T11:30:00+05:00",
    reason: "Cough",
  });
  const rabiaProp = await createPendingProposal({
    patientId: rabia.id,
    action: "CREATE",
    doctorId: nadiaDoc.id,
    newStartIso: "2026-12-18T11:30:00+05:00",
    reason: "Headache",
  });
  assert.equal(hiraProp.ok, true);
  assert.equal(rabiaProp.ok, true);
  if (!hiraProp.ok || !rabiaProp.ok) throw new Error("Setup failed");

  const [resA, resB] = await Promise.all([
    executeProposal(hiraProp.proposal.id, hira.id),
    executeProposal(rabiaProp.proposal.id, rabia.id),
  ]);
  const winners = [resA, resB].filter((r) => r.ok);
  const losers = [resA, resB].filter((r) => !r.ok);
  assert.equal(winners.length, 1, "Exactly 1 concurrent booking should win");
  assert.equal(losers.length, 1, "Exactly 1 concurrent booking should lose");
  if (!losers[0].ok) {
    assert.equal(losers[0].code, "SLOT_TAKEN");
    assert.ok((losers[0].alternatives?.length ?? 0) > 0);
  }
  console.log("[PASS] Double-booking blocked (SLOT_TAKEN, concurrent race, and Postgres 23505)");

  // Test cancelPendingProposal leaves appointments untouched
  const cancelProp = await createPendingProposal({
    patientId: hira.id,
    action: "CREATE",
    doctorId: kashifDoc.id,
    newStartIso: "2026-12-18T16:00:00+05:00",
    reason: "Toothache",
  });
  assert.equal(cancelProp.ok, true);
  if (!cancelProp.ok) throw new Error("Expected proposal");
  const cancelPropRes = await cancelPendingProposal(cancelProp.proposal.id, hira.id);
  assert.equal(cancelPropRes.ok, true);
  const [propRow] = await db
    .select()
    .from(pendingProposals)
    .where(eq(pendingProposals.id, cancelProp.proposal.id));
  assert.equal(propRow.status, "CANCELLED");

  // 4. Edge cases: Saturday & doctor off-day
  const saturdayRes = await getDoctorSlotsForDate(nadiaDoc.id, "2026-12-19");
  assert.equal(saturdayRes.open, false);
  assert.equal(saturdayRes.reason, "CLINIC_CLOSED");
  assert.ok(saturdayRes.alternatives.length > 0);
  assert.equal(saturdayRes.alternatives[0].date, "2026-12-21"); // Monday

  const kashifOffRes = await getDoctorSlotsForDate(kashifDoc.id, "2026-12-15");
  assert.equal(kashifOffRes.open, false);
  assert.equal(kashifOffRes.reason, "DOCTOR_OFF_DAY");
  assert.ok(kashifOffRes.alternatives.length > 0);
  assert.ok(
    kashifOffRes.alternatives.every(
      (alt) => getKarachiWeekday(alt.date) === 1 || getKarachiWeekday(alt.date) === 3 || getKarachiWeekday(alt.date) === 5
    )
  );
  console.log("[PASS] Weekend CLINIC_CLOSED & Doctor DOCTOR_OFF_DAY alternatives");

  // Admin & Doctor read helpers
  const adminData = await getAllAppointmentsWithLogs();
  assert.ok(adminData.appointments.length >= 3);
  assert.ok(adminData.changeLogs.length >= 1);
  const nadiaView = await getDoctorAppointments(nadiaUser.id);
  assert.ok(nadiaView && nadiaView.doctor.id === nadiaDoc.id);
  console.log("[PASS] Admin & Doctor read helpers");

  // 5. Final clean reset
  await resetDemoData();
  const finalBooked = await db
    .select()
    .from(appointments)
    .where(eq(appointments.status, "BOOKED"));
  assert.equal(finalBooked.length, 3);
  console.log("[PASS] Final resetDemoData() restored exact 3 booked appointments");
  console.log("=== All Dev 1 checks passed! ===");
}

main()
  .catch((err) => {
    console.error("[FAIL]", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getPool().end();
  });
