import { and, asc, desc, eq, gte, inArray, lt } from "drizzle-orm";
import { db } from "@/db";
import {
  appointments,
  changeLogs,
  doctors,
  pendingProposals,
  users,
} from "@/db/schema";
import {
  addDaysYYYYMMDD,
  buildKarachiIso,
  formatClinicDate,
  formatClinicDateTime,
  formatShortClinicDateTime,
  getClinicDateString,
  getClinicNow,
  getKarachiWeekday,
  toKarachiDateString,
  toKarachiIso,
  toKarachiTimeString,
} from "@/lib/clinic-time";

export interface DoctorDTO {
  id: string;
  userId: string | null;
  name: string;
  speciality: string;
  workingDays: number[];
  startHour: number;
  endHour: number;
}

export interface AppointmentDTO {
  id: string;
  doctorId: string;
  doctorName: string;
  speciality: string;
  patientId: string;
  startTime: string;
  date: string;
  time: string;
  displayDateTime: string;
  fullDateTime: string;
  status: "BOOKED" | "CANCELLED";
  reason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AlternativeSlotDTO {
  doctorId: string;
  doctorName: string;
  speciality: string;
  date: string;
  time: string;
  iso: string;
  displayDateTime: string;
  fullDateTime: string;
}

export interface SlotCheckResult {
  open: boolean;
  reason?: "PAST_DATE" | "CLINIC_CLOSED" | "DOCTOR_OFF_DAY";
  message?: string;
  doctor: DoctorDTO;
  date: string;
  formattedDate: string;
  availableSlots: string[];
  bookedSlots: string[];
  alternatives: AlternativeSlotDTO[];
}

export interface ProposalCardDTO {
  id: string;
  patientId: string;
  action: "CREATE" | "RESCHEDULE" | "CANCEL";
  status: "PENDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED";
  appointmentId: string | null;
  doctorId: string;
  doctorName: string;
  speciality: string;
  oldStartTime: string | null;
  newStartTime: string | null;
  fromDate?: string;
  fromTime?: string;
  fromDisplay?: string;
  toDate?: string;
  toTime?: string;
  toDisplay?: string;
  date?: string;
  time?: string;
  dateTimeDisplay?: string;
  reason: string | null;
  createdAt: string;
}

export interface ChangeLogDTO {
  id: string;
  appointmentId: string;
  action: "BOOKED" | "RESCHEDULED" | "CANCELLED";
  oldStartTime: string | null;
  newStartTime: string | null;
  oldDisplay: string | null;
  newDisplay: string | null;
  performedByName: string;
  performedByRole: string;
  doctorName?: string;
  patientName?: string;
  createdAt: string;
  createdAtDisplay: string;
}

export interface AdminAppointmentDTO extends AppointmentDTO {
  patientName: string;
  patientEmail: string;
  changeLogs: ChangeLogDTO[];
}

export interface AdminAppointmentsResult {
  appointments: AdminAppointmentDTO[];
  changeLogs: ChangeLogDTO[];
}

export interface DoctorAppointmentsResult {
  doctor: DoctorDTO;
  appointments: Array<
    AppointmentDTO & {
      patientName: string;
      patientEmail: string;
    }
  >;
}

const WEEKDAY_NAMES = [
  "",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

function mapDoctorRow(row: typeof doctors.$inferSelect): DoctorDTO {
  return {
    id: row.id,
    userId: row.userId ?? null,
    name: row.name,
    speciality: row.speciality,
    workingDays: [...row.workingDays],
    startHour: row.startHour,
    endHour: row.endHour,
  };
}

function mapAppointmentRow(
  row: typeof appointments.$inferSelect,
  doctor: { name: string; speciality: string }
): AppointmentDTO {
  const startIso = toKarachiIso(row.startTime);
  return {
    id: row.id,
    doctorId: row.doctorId,
    doctorName: doctor.name,
    speciality: doctor.speciality,
    patientId: row.patientId,
    startTime: startIso,
    date: toKarachiDateString(row.startTime),
    time: toKarachiTimeString(row.startTime),
    displayDateTime: formatShortClinicDateTime(row.startTime),
    fullDateTime: formatClinicDateTime(row.startTime),
    status: row.status as "BOOKED" | "CANCELLED",
    reason: row.reason ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapProposalRow(
  row: typeof pendingProposals.$inferSelect,
  doctor: { name: string; speciality: string }
): ProposalCardDTO {
  const oldIso = row.oldStartTime ? toKarachiIso(row.oldStartTime) : null;
  const newIso = row.newStartTime ? toKarachiIso(row.newStartTime) : null;
  const fromDate = row.oldStartTime
    ? toKarachiDateString(row.oldStartTime)
    : undefined;
  const fromTime = row.oldStartTime
    ? toKarachiTimeString(row.oldStartTime)
    : undefined;
  const fromDisplay = row.oldStartTime
    ? formatClinicDateTime(row.oldStartTime)
    : undefined;
  const toDate = row.newStartTime
    ? toKarachiDateString(row.newStartTime)
    : undefined;
  const toTime = row.newStartTime
    ? toKarachiTimeString(row.newStartTime)
    : undefined;
  const toDisplay = row.newStartTime
    ? formatClinicDateTime(row.newStartTime)
    : undefined;

  const primaryDate = toDate ?? fromDate;
  const primaryTime = toTime ?? fromTime;
  const primaryDisplay = toDisplay ?? fromDisplay;

  return {
    id: row.id,
    patientId: row.patientId,
    action: row.action as "CREATE" | "RESCHEDULE" | "CANCEL",
    status: row.status as "PENDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED",
    appointmentId: row.appointmentId ?? null,
    doctorId: row.doctorId,
    doctorName: doctor.name,
    speciality: doctor.speciality,
    oldStartTime: oldIso,
    newStartTime: newIso,
    fromDate,
    fromTime,
    fromDisplay,
    toDate,
    toTime,
    toDisplay,
    date: primaryDate,
    time: primaryTime,
    dateTimeDisplay: primaryDisplay,
    reason: row.reason ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

function generateHalfHourSlots(startHour: number, endHour: number): string[] {
  const slots: string[] = [];
  for (let hour = startHour; hour < endHour; hour += 1) {
    const hh = String(hour).padStart(2, "0");
    slots.push(`${hh}:00`, `${hh}:30`);
  }
  return slots;
}

function toMinutes(timeHHMM: string): number {
  const [hh, mm] = timeHHMM.split(":").map(Number);
  return hh * 60 + mm;
}

function buildAlternativeSlot(
  doctor: DoctorDTO,
  dateYYYYMMDD: string,
  timeHHMM: string
): AlternativeSlotDTO {
  const iso = buildKarachiIso(dateYYYYMMDD, timeHHMM);
  return {
    doctorId: doctor.id,
    doctorName: doctor.name,
    speciality: doctor.speciality,
    date: dateYYYYMMDD,
    time: timeHHMM,
    iso,
    displayDateTime: formatShortClinicDateTime(iso),
    fullDateTime: formatClinicDateTime(iso),
  };
}

function isUniqueViolationError(err: unknown): boolean {
  let current: unknown = err;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (typeof current === "object" && current !== null) {
      const code = (current as { code?: unknown }).code;
      if (code === "23505") {
        return true;
      }
      current = (current as { cause?: unknown }).cause;
    } else {
      break;
    }
  }
  return false;
}

async function getDoctorOrThrow(doctorId: string): Promise<DoctorDTO> {
  const [doc] = await db
    .select()
    .from(doctors)
    .where(eq(doctors.id, doctorId))
    .limit(1);
  if (!doc) {
    throw new Error(`Doctor not found: ${doctorId}`);
  }
  return mapDoctorRow(doc);
}

function formatWorkingDaysList(workingDays: number[]): string {
  return workingDays.map((d) => WEEKDAY_NAMES[d] ?? String(d)).join(", ");
}

function validateKarachiIsoSlotShape(
  doctor: DoctorDTO,
  newStartIso: string
):
  | { ok: true; dateObj: Date; dateYYYYMMDD: string; timeHHMM: string }
  | {
      ok: false;
      code: string;
      message: string;
      targetDate: string;
      targetTime?: string;
    } {
  const dateObj = new Date(newStartIso);
  if (Number.isNaN(dateObj.getTime())) {
    return {
      ok: false,
      code: "INVALID_SLOT",
      message: "Invalid date or time provided.",
      targetDate: getClinicDateString(),
    };
  }

  const dateYYYYMMDD = toKarachiDateString(dateObj);
  const timeHHMM = toKarachiTimeString(dateObj);
  const clinicToday = getClinicDateString();
  const clinicNow = getClinicNow();

  if (dateYYYYMMDD < clinicToday || dateObj.getTime() < clinicNow.getTime()) {
    return {
      ok: false,
      code: "PAST_DATE",
      message: `Cannot book a slot in the past (${formatShortClinicDateTime(dateObj)}).`,
      targetDate: clinicToday,
    };
  }

  const weekday = getKarachiWeekday(dateYYYYMMDD);
  if (weekday === 6 || weekday === 7) {
    return {
      ok: false,
      code: "CLINIC_CLOSED",
      message: `ShifaCare Family Clinic is closed on ${WEEKDAY_NAMES[weekday]} (${formatClinicDate(dateYYYYMMDD)}).`,
      targetDate: addDaysYYYYMMDD(dateYYYYMMDD, 1),
      targetTime: timeHHMM,
    };
  }

  if (!doctor.workingDays.includes(weekday)) {
    return {
      ok: false,
      code: "DOCTOR_OFF_DAY",
      message: `${doctor.name} does not work on ${WEEKDAY_NAMES[weekday]} (${formatClinicDate(dateYYYYMMDD)}). Working days: ${formatWorkingDaysList(doctor.workingDays)}.`,
      targetDate: addDaysYYYYMMDD(dateYYYYMMDD, 1),
      targetTime: timeHHMM,
    };
  }

  const [hhStr, mmStr] = timeHHMM.split(":");
  const hh = Number(hhStr);
  const mm = Number(mmStr);
  const normalizedIso = buildKarachiIso(dateYYYYMMDD, timeHHMM);
  const isWholeHalfHour =
    (mm === 0 || mm === 30) &&
    new Date(normalizedIso).getTime() === dateObj.getTime();

  if (!isWholeHalfHour) {
    return {
      ok: false,
      code: "INVALID_SLOT_ALIGNMENT",
      message: "Appointments must start on the hour (:00) or half-hour (:30).",
      targetDate: dateYYYYMMDD,
      targetTime: timeHHMM,
    };
  }

  if (hh < doctor.startHour || hh >= doctor.endHour) {
    return {
      ok: false,
      code: "OUTSIDE_WORKING_HOURS",
      message: `${doctor.name} is only available between ${String(doctor.startHour).padStart(2, "0")}:00 and ${String(doctor.endHour).padStart(2, "0")}:00.`,
      targetDate: dateYYYYMMDD,
      targetTime: timeHHMM,
    };
  }

  return { ok: true, dateObj, dateYYYYMMDD, timeHHMM };
}

export async function listDoctors(): Promise<DoctorDTO[]> {
  const rows = await db.select().from(doctors).orderBy(asc(doctors.startHour));
  return rows.map(mapDoctorRow);
}

export async function resolveDoctor(
  nameOrSpeciality: string
): Promise<DoctorDTO | null> {
  const query = nameOrSpeciality.trim().toLowerCase();
  if (!query) return null;

  const allDoctors = await listDoctors();

  const directMatch = allDoctors.find(
    (d) =>
      d.name.toLowerCase().includes(query) ||
      d.speciality.toLowerCase().includes(query)
  );
  if (directMatch) return directMatch;

  const keywordGroups: Array<{ keywords: string[]; doctorMatch: string }> = [
    {
      keywords: ["nadia", "rehman", "gp", "general", "physician"],
      doctorMatch: "nadia",
    },
    {
      keywords: ["kashif", "mir", "dentist", "dental", "dentistry", "teeth", "tooth", "daant", "dant"],
      doctorMatch: "kashif",
    },
    {
      keywords: [
        "amna",
        "farooq",
        "paediatrician",
        "pediatrician",
        "paediatric",
        "pediatric",
        "pediatrics",
        "paediatrics",
        "child",
        "children",
        "kid",
        "kids",
        "bacha",
        "bachay",
        "bachon",
      ],
      doctorMatch: "amna",
    },
  ];

  for (const group of keywordGroups) {
    if (group.keywords.some((kw) => query.includes(kw))) {
      const matched = allDoctors.find((d) =>
        d.name.toLowerCase().includes(group.doctorMatch)
      );
      if (matched) return matched;
    }
  }

  return null;
}

export async function getPatientAppointments(
  patientId: string
): Promise<AppointmentDTO[]> {
  const rows = await db
    .select({
      appointment: appointments,
      doctorName: doctors.name,
      speciality: doctors.speciality,
    })
    .from(appointments)
    .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
    .where(eq(appointments.patientId, patientId))
    .orderBy(asc(appointments.startTime));

  return rows.map((row) =>
    mapAppointmentRow(row.appointment, {
      name: row.doctorName,
      speciality: row.speciality,
    })
  );
}

export async function findNearestAlternativeSlots(
  doctorId: string,
  targetDateYYYYMMDD: string,
  targetTimeHHMM?: string,
  count = 4
): Promise<AlternativeSlotDTO[]> {
  const doctor = await getDoctorOrThrow(doctorId);
  const clinicToday = getClinicDateString();
  const clinicNow = getClinicNow();
  const startDate =
    targetDateYYYYMMDD < clinicToday ? clinicToday : targetDateYYYYMMDD;
  const endDate = addDaysYYYYMMDD(startDate, 15);

  const rangeStart = new Date(buildKarachiIso(startDate, "00:00"));
  const rangeEnd = new Date(buildKarachiIso(endDate, "00:00"));

  const bookedRows = await db
    .select({ startTime: appointments.startTime })
    .from(appointments)
    .where(
      and(
        eq(appointments.doctorId, doctorId),
        eq(appointments.status, "BOOKED"),
        gte(appointments.startTime, rangeStart),
        lt(appointments.startTime, rangeEnd)
      )
    );

  const bookedKeys = new Set(
    bookedRows.map(
      (r) =>
        `${toKarachiDateString(r.startTime)}|${toKarachiTimeString(r.startTime)}`
    )
  );

  const allSlots = generateHalfHourSlots(doctor.startHour, doctor.endHour);
  const results: AlternativeSlotDTO[] = [];

  for (let offset = 0; offset <= 14 && results.length < count; offset += 1) {
    const dateStr = addDaysYYYYMMDD(startDate, offset);
    const weekday = getKarachiWeekday(dateStr);
    if (weekday === 6 || weekday === 7) continue;
    if (!doctor.workingDays.includes(weekday)) continue;

    let candidateTimes = allSlots.filter((timeHHMM) => {
      const slotIso = buildKarachiIso(dateStr, timeHHMM);
      if (new Date(slotIso).getTime() < clinicNow.getTime()) return false;
      return !bookedKeys.has(`${dateStr}|${timeHHMM}`);
    });

    if (dateStr === targetDateYYYYMMDD && targetTimeHHMM) {
      const targetMins = toMinutes(targetTimeHHMM);
      candidateTimes = [...candidateTimes].sort((a, b) => {
        const diff =
          Math.abs(toMinutes(a) - targetMins) -
          Math.abs(toMinutes(b) - targetMins);
        return diff !== 0 ? diff : toMinutes(a) - toMinutes(b);
      });
    }

    for (const timeHHMM of candidateTimes) {
      results.push(buildAlternativeSlot(doctor, dateStr, timeHHMM));
      if (results.length >= count) break;
    }
  }

  return results;
}

export async function getDoctorSlotsForDate(
  doctorId: string,
  dateYYYYMMDD: string
): Promise<SlotCheckResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYYYYMMDD)) {
    throw new Error(`Invalid date format (expected YYYY-MM-DD): ${dateYYYYMMDD}`);
  }

  const doctor = await getDoctorOrThrow(doctorId);
  const clinicToday = getClinicDateString();
  const clinicNow = getClinicNow();
  const formattedDate = formatClinicDate(dateYYYYMMDD);

  if (dateYYYYMMDD < clinicToday) {
    const alternatives = await findNearestAlternativeSlots(
      doctorId,
      clinicToday,
      undefined,
      4
    );
    return {
      open: false,
      reason: "PAST_DATE",
      message: `${formattedDate} is in the past. Clinic today is ${formatClinicDate(clinicToday)}.`,
      doctor,
      date: dateYYYYMMDD,
      formattedDate,
      availableSlots: [],
      bookedSlots: [],
      alternatives,
    };
  }

  const weekday = getKarachiWeekday(dateYYYYMMDD);
  if (weekday === 6 || weekday === 7) {
    const alternatives = await findNearestAlternativeSlots(
      doctorId,
      addDaysYYYYMMDD(dateYYYYMMDD, 1),
      undefined,
      4
    );
    return {
      open: false,
      reason: "CLINIC_CLOSED",
      message: `ShifaCare Family Clinic is closed on ${WEEKDAY_NAMES[weekday]} (${formattedDate}).`,
      doctor,
      date: dateYYYYMMDD,
      formattedDate,
      availableSlots: [],
      bookedSlots: [],
      alternatives,
    };
  }

  if (!doctor.workingDays.includes(weekday)) {
    const alternatives = await findNearestAlternativeSlots(
      doctorId,
      addDaysYYYYMMDD(dateYYYYMMDD, 1),
      undefined,
      4
    );
    return {
      open: false,
      reason: "DOCTOR_OFF_DAY",
      message: `${doctor.name} does not work on ${WEEKDAY_NAMES[weekday]} (${formattedDate}). Working days: ${formatWorkingDaysList(doctor.workingDays)}.`,
      doctor,
      date: dateYYYYMMDD,
      formattedDate,
      availableSlots: [],
      bookedSlots: [],
      alternatives,
    };
  }

  const dayStart = new Date(buildKarachiIso(dateYYYYMMDD, "00:00"));
  const nextDayStart = new Date(
    buildKarachiIso(addDaysYYYYMMDD(dateYYYYMMDD, 1), "00:00")
  );

  const bookedRows = await db
    .select({ startTime: appointments.startTime })
    .from(appointments)
    .where(
      and(
        eq(appointments.doctorId, doctorId),
        eq(appointments.status, "BOOKED"),
        gte(appointments.startTime, dayStart),
        lt(appointments.startTime, nextDayStart)
      )
    )
    .orderBy(asc(appointments.startTime));

  const bookedSet = new Set(
    bookedRows.map((row) => toKarachiTimeString(row.startTime))
  );

  const allSlots = generateHalfHourSlots(doctor.startHour, doctor.endHour);
  const availableSlots: string[] = [];
  const bookedSlots: string[] = [];

  for (const timeHHMM of allSlots) {
    const slotDate = new Date(buildKarachiIso(dateYYYYMMDD, timeHHMM));
    if (bookedSet.has(timeHHMM)) {
      bookedSlots.push(timeHHMM);
      continue;
    }
    if (slotDate.getTime() >= clinicNow.getTime()) {
      availableSlots.push(timeHHMM);
    }
  }

  const alternatives =
    availableSlots.length > 0
      ? availableSlots
          .slice(0, 4)
          .map((timeHHMM) => buildAlternativeSlot(doctor, dateYYYYMMDD, timeHHMM))
      : await findNearestAlternativeSlots(
          doctorId,
          addDaysYYYYMMDD(dateYYYYMMDD, 1),
          undefined,
          4
        );

  return {
    open: true,
    doctor,
    date: dateYYYYMMDD,
    formattedDate,
    availableSlots,
    bookedSlots,
    alternatives,
  };
}

export async function createPendingProposal(input: {
  patientId: string;
  action: "CREATE" | "RESCHEDULE" | "CANCEL";
  doctorId: string;
  appointmentId?: string;
  newStartIso?: string;
  reason?: string;
}): Promise<
  | { ok: true; proposal: ProposalCardDTO }
  | {
      ok: false;
      code: string;
      message: string;
      alternatives?: AlternativeSlotDTO[];
    }
> {
  const [docRow] = await db
    .select()
    .from(doctors)
    .where(eq(doctors.id, input.doctorId))
    .limit(1);

  if (!docRow) {
    return {
      ok: false,
      code: "DOCTOR_NOT_FOUND",
      message: "Requested doctor was not found.",
    };
  }
  const doctor = mapDoctorRow(docRow);

  let oldStartTime: Date | null = null;
  let effectiveDoctorId = doctor.id;
  let effectiveDoctor = doctor;
  let effectiveReason = input.reason?.trim() || null;

  if (input.action === "RESCHEDULE" || input.action === "CANCEL") {
    if (!input.appointmentId) {
      return {
        ok: false,
        code: "APPOINTMENT_REQUIRED",
        message: "An active appointment ID is required.",
      };
    }

    const [existingAppt] = await db
      .select()
      .from(appointments)
      .where(
        and(
          eq(appointments.id, input.appointmentId),
          eq(appointments.patientId, input.patientId),
          eq(appointments.status, "BOOKED")
        )
      )
      .limit(1);

    if (!existingAppt) {
      return {
        ok: false,
        code: "APPOINTMENT_NOT_FOUND",
        message: "Active booked appointment not found for this patient.",
      };
    }

    oldStartTime = existingAppt.startTime;
    effectiveDoctorId = existingAppt.doctorId;
    if (effectiveDoctorId !== doctor.id) {
      effectiveDoctor = await getDoctorOrThrow(effectiveDoctorId);
    }
    if (!effectiveReason) {
      effectiveReason = existingAppt.reason ?? null;
    }
  }

  let newStartTime: Date | null = null;

  if (input.action === "CREATE" || input.action === "RESCHEDULE") {
    if (!input.newStartIso) {
      return {
        ok: false,
        code: "MISSING_START_TIME",
        message: "A target date and time is required.",
      };
    }

    const shapeCheck = validateKarachiIsoSlotShape(
      effectiveDoctor,
      input.newStartIso
    );
    if (!shapeCheck.ok) {
      const alternatives = await findNearestAlternativeSlots(
        effectiveDoctor.id,
        shapeCheck.targetDate,
        shapeCheck.targetTime,
        4
      );
      return {
        ok: false,
        code: shapeCheck.code,
        message: shapeCheck.message,
        alternatives,
      };
    }

    if (
      oldStartTime &&
      oldStartTime.getTime() === shapeCheck.dateObj.getTime()
    ) {
      const alternatives = await findNearestAlternativeSlots(
        effectiveDoctor.id,
        shapeCheck.dateYYYYMMDD,
        shapeCheck.timeHHMM,
        4
      );
      return {
        ok: false,
        code: "SAME_SLOT",
        message: "Your appointment is already scheduled at that exact time.",
        alternatives,
      };
    }

    const [conflict] = await db
      .select({ id: appointments.id })
      .from(appointments)
      .where(
        and(
          eq(appointments.doctorId, effectiveDoctor.id),
          eq(appointments.startTime, shapeCheck.dateObj),
          eq(appointments.status, "BOOKED")
        )
      )
      .limit(1);

    if (conflict) {
      const alternatives = await findNearestAlternativeSlots(
        effectiveDoctor.id,
        shapeCheck.dateYYYYMMDD,
        shapeCheck.timeHHMM,
        4
      );
      return {
        ok: false,
        code: "SLOT_TAKEN",
        message: `${effectiveDoctor.name} already has a booked appointment at ${formatClinicDateTime(shapeCheck.dateObj)}.`,
        alternatives,
      };
    }

    newStartTime = shapeCheck.dateObj;
  }

  const inserted = await db.transaction(async (tx) => {
    await tx
      .update(pendingProposals)
      .set({ status: "EXPIRED" })
      .where(
        and(
          eq(pendingProposals.patientId, input.patientId),
          eq(pendingProposals.status, "PENDING")
        )
      );

    const [created] = await tx
      .insert(pendingProposals)
      .values({
        patientId: input.patientId,
        action: input.action,
        appointmentId: input.appointmentId ?? null,
        doctorId: effectiveDoctor.id,
        oldStartTime,
        newStartTime,
        reason: effectiveReason,
        status: "PENDING",
      })
      .returning();

    return created;
  });

  return {
    ok: true,
    proposal: mapProposalRow(inserted, effectiveDoctor),
  };
}

export async function getActivePendingProposal(
  patientId: string
): Promise<ProposalCardDTO | null> {
  const [row] = await db
    .select({
      proposal: pendingProposals,
      doctorName: doctors.name,
      speciality: doctors.speciality,
    })
    .from(pendingProposals)
    .innerJoin(doctors, eq(pendingProposals.doctorId, doctors.id))
    .where(
      and(
        eq(pendingProposals.patientId, patientId),
        eq(pendingProposals.status, "PENDING")
      )
    )
    .orderBy(desc(pendingProposals.createdAt))
    .limit(1);

  if (!row) return null;

  return mapProposalRow(row.proposal, {
    name: row.doctorName,
    speciality: row.speciality,
  });
}

export async function executeProposal(
  proposalId: string,
  patientId: string
): Promise<
  | {
      ok: true;
      appointment: AppointmentDTO;
      action: "CREATE" | "RESCHEDULE" | "CANCEL";
    }
  | {
      ok: false;
      code: "SLOT_TAKEN" | "NOT_FOUND" | "INVALID_SLOT";
      message: string;
      alternatives?: AlternativeSlotDTO[];
    }
> {
  const [proposalSnapshot] = await db
    .select()
    .from(pendingProposals)
    .where(
      and(
        eq(pendingProposals.id, proposalId),
        eq(pendingProposals.patientId, patientId)
      )
    )
    .limit(1);

  if (!proposalSnapshot || proposalSnapshot.status !== "PENDING") {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Pending proposal not found or no longer active.",
    };
  }

  try {
    const txResult = await db.transaction(async (tx) => {
      const [proposal] = await tx
        .select()
        .from(pendingProposals)
        .where(
          and(
            eq(pendingProposals.id, proposalId),
            eq(pendingProposals.patientId, patientId),
            eq(pendingProposals.status, "PENDING")
          )
        )
        .limit(1);

      if (!proposal) {
        return {
          status: "NOT_FOUND" as const,
          message: "Pending proposal not found or already processed.",
        };
      }

      const [patient] = await tx
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(eq(users.id, patientId))
        .limit(1);

      if (!patient) {
        return {
          status: "NOT_FOUND" as const,
          message: "Patient account not found.",
        };
      }

      const [docRow] = await tx
        .select()
        .from(doctors)
        .where(eq(doctors.id, proposal.doctorId))
        .limit(1);

      if (!docRow) {
        return {
          status: "NOT_FOUND" as const,
          message: "Doctor not found.",
        };
      }
      const doctor = mapDoctorRow(docRow);

      if (proposal.action === "CREATE") {
        if (!proposal.newStartTime) {
          return {
            status: "INVALID_SLOT" as const,
            message: "Proposal is missing a start time.",
          };
        }

        const shapeCheck = validateKarachiIsoSlotShape(
          doctor,
          proposal.newStartTime.toISOString()
        );
        if (!shapeCheck.ok) {
          return {
            status: "INVALID_SLOT" as const,
            message: shapeCheck.message,
            doctorId: doctor.id,
            targetDate: shapeCheck.targetDate,
            targetTime: shapeCheck.targetTime,
          };
        }

        const [existingConflict] = await tx
          .select({ id: appointments.id })
          .from(appointments)
          .where(
            and(
              eq(appointments.doctorId, doctor.id),
              eq(appointments.startTime, proposal.newStartTime),
              eq(appointments.status, "BOOKED")
            )
          )
          .limit(1);

        if (existingConflict) {
          return {
            status: "SLOT_TAKEN" as const,
            doctorId: doctor.id,
            targetDate: toKarachiDateString(proposal.newStartTime),
            targetTime: toKarachiTimeString(proposal.newStartTime),
          };
        }

        const [createdAppt] = await tx
          .insert(appointments)
          .values({
            doctorId: doctor.id,
            patientId,
            startTime: proposal.newStartTime,
            status: "BOOKED",
            reason: proposal.reason ?? null,
          })
          .returning();

        await tx.insert(changeLogs).values({
          appointmentId: createdAppt.id,
          action: "BOOKED",
          oldStartTime: null,
          newStartTime: createdAppt.startTime,
          performedByName: patient.name,
          performedByRole: "patient",
        });

        await tx
          .update(pendingProposals)
          .set({ status: "CONFIRMED", appointmentId: createdAppt.id })
          .where(eq(pendingProposals.id, proposal.id));

        return {
          status: "OK" as const,
          action: "CREATE" as const,
          appointment: mapAppointmentRow(createdAppt, doctor),
        };
      }

      if (proposal.action === "RESCHEDULE") {
        if (!proposal.appointmentId || !proposal.newStartTime) {
          return {
            status: "INVALID_SLOT" as const,
            message: "Proposal is missing appointment or target time.",
          };
        }

        const [existingAppt] = await tx
          .select()
          .from(appointments)
          .where(
            and(
              eq(appointments.id, proposal.appointmentId),
              eq(appointments.patientId, patientId),
              eq(appointments.status, "BOOKED")
            )
          )
          .limit(1);

        if (!existingAppt) {
          return {
            status: "NOT_FOUND" as const,
            message: "Original booked appointment no longer exists.",
          };
        }

        const shapeCheck = validateKarachiIsoSlotShape(
          doctor,
          proposal.newStartTime.toISOString()
        );
        if (!shapeCheck.ok) {
          return {
            status: "INVALID_SLOT" as const,
            message: shapeCheck.message,
            doctorId: doctor.id,
            targetDate: shapeCheck.targetDate,
            targetTime: shapeCheck.targetTime,
          };
        }

        const [existingConflict] = await tx
          .select({ id: appointments.id })
          .from(appointments)
          .where(
            and(
              eq(appointments.doctorId, doctor.id),
              eq(appointments.startTime, proposal.newStartTime),
              eq(appointments.status, "BOOKED")
            )
          )
          .limit(1);

        if (existingConflict) {
          return {
            status: "SLOT_TAKEN" as const,
            doctorId: doctor.id,
            targetDate: toKarachiDateString(proposal.newStartTime),
            targetTime: toKarachiTimeString(proposal.newStartTime),
          };
        }

        const [updatedAppt] = await tx
          .update(appointments)
          .set({
            startTime: proposal.newStartTime,
            reason: proposal.reason ?? existingAppt.reason,
            updatedAt: new Date(),
          })
          .where(eq(appointments.id, existingAppt.id))
          .returning();

        await tx.insert(changeLogs).values({
          appointmentId: updatedAppt.id,
          action: "RESCHEDULED",
          oldStartTime: existingAppt.startTime,
          newStartTime: updatedAppt.startTime,
          performedByName: patient.name,
          performedByRole: "patient",
        });

        await tx
          .update(pendingProposals)
          .set({ status: "CONFIRMED" })
          .where(eq(pendingProposals.id, proposal.id));

        return {
          status: "OK" as const,
          action: "RESCHEDULE" as const,
          appointment: mapAppointmentRow(updatedAppt, doctor),
        };
      }

      // CANCEL
      if (!proposal.appointmentId) {
        return {
          status: "NOT_FOUND" as const,
          message: "Proposal is missing appointment ID.",
        };
      }

      const [existingAppt] = await tx
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.id, proposal.appointmentId),
            eq(appointments.patientId, patientId),
            eq(appointments.status, "BOOKED")
          )
        )
        .limit(1);

      if (!existingAppt) {
        return {
          status: "NOT_FOUND" as const,
          message: "Booked appointment not found or already cancelled.",
        };
      }

      const [cancelledAppt] = await tx
        .update(appointments)
        .set({
          status: "CANCELLED",
          updatedAt: new Date(),
        })
        .where(eq(appointments.id, existingAppt.id))
        .returning();

      await tx.insert(changeLogs).values({
        appointmentId: cancelledAppt.id,
        action: "CANCELLED",
        oldStartTime: existingAppt.startTime,
        newStartTime: null,
        performedByName: patient.name,
        performedByRole: "patient",
      });

      await tx
        .update(pendingProposals)
        .set({ status: "CONFIRMED" })
        .where(eq(pendingProposals.id, proposal.id));

      return {
        status: "OK" as const,
        action: "CANCEL" as const,
        appointment: mapAppointmentRow(cancelledAppt, doctor),
      };
    });

    if (txResult.status === "OK") {
      return {
        ok: true,
        appointment: txResult.appointment,
        action: txResult.action,
      };
    }

    if (txResult.status === "SLOT_TAKEN") {
      await db
        .update(pendingProposals)
        .set({ status: "EXPIRED" })
        .where(eq(pendingProposals.id, proposalId));

      const alternatives = await findNearestAlternativeSlots(
        txResult.doctorId,
        txResult.targetDate,
        txResult.targetTime,
        4
      );
      return {
        ok: false,
        code: "SLOT_TAKEN",
        message: "That slot was just booked by someone else.",
        alternatives,
      };
    }

    if (txResult.status === "INVALID_SLOT") {
      await db
        .update(pendingProposals)
        .set({ status: "EXPIRED" })
        .where(eq(pendingProposals.id, proposalId));

      const alternatives =
        txResult.doctorId && txResult.targetDate
          ? await findNearestAlternativeSlots(
              txResult.doctorId,
              txResult.targetDate,
              txResult.targetTime,
              4
            )
          : undefined;

      return {
        ok: false,
        code: "INVALID_SLOT",
        message: txResult.message,
        alternatives,
      };
    }

    return {
      ok: false,
      code: "NOT_FOUND",
      message: txResult.message,
    };
  } catch (err) {
    if (isUniqueViolationError(err)) {
      await db
        .update(pendingProposals)
        .set({ status: "EXPIRED" })
        .where(eq(pendingProposals.id, proposalId));

      const targetDate = proposalSnapshot.newStartTime
        ? toKarachiDateString(proposalSnapshot.newStartTime)
        : getClinicDateString();
      const targetTime = proposalSnapshot.newStartTime
        ? toKarachiTimeString(proposalSnapshot.newStartTime)
        : undefined;

      const alternatives = await findNearestAlternativeSlots(
        proposalSnapshot.doctorId,
        targetDate,
        targetTime,
        4
      );

      return {
        ok: false,
        code: "SLOT_TAKEN",
        message: "That slot was just booked by someone else.",
        alternatives,
      };
    }
    throw err;
  }
}

export async function cancelPendingProposal(
  proposalId: string,
  patientId: string
): Promise<{ ok: boolean }> {
  const updated = await db
    .update(pendingProposals)
    .set({ status: "CANCELLED" })
    .where(
      and(
        eq(pendingProposals.id, proposalId),
        eq(pendingProposals.patientId, patientId),
        eq(pendingProposals.status, "PENDING")
      )
    )
    .returning({ id: pendingProposals.id });

  return { ok: updated.length > 0 };
}

export async function getAllAppointmentsWithLogs(filters?: {
  doctorId?: string;
  dateYYYYMMDD?: string;
}): Promise<AdminAppointmentsResult> {
  const conditions = [];
  if (filters?.doctorId) {
    conditions.push(eq(appointments.doctorId, filters.doctorId));
  }
  if (filters?.dateYYYYMMDD) {
    const dayStart = new Date(buildKarachiIso(filters.dateYYYYMMDD, "00:00"));
    const nextDay = new Date(
      buildKarachiIso(addDaysYYYYMMDD(filters.dateYYYYMMDD, 1), "00:00")
    );
    conditions.push(gte(appointments.startTime, dayStart));
    conditions.push(lt(appointments.startTime, nextDay));
  }

  const apptRows = await db
    .select({
      appointment: appointments,
      doctorName: doctors.name,
      speciality: doctors.speciality,
      patientName: users.name,
      patientEmail: users.email,
    })
    .from(appointments)
    .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
    .innerJoin(users, eq(appointments.patientId, users.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(appointments.startTime));

  const apptIds = apptRows.map((r) => r.appointment.id);

  const apptLogRows =
    apptIds.length > 0
      ? await db
          .select()
          .from(changeLogs)
          .where(inArray(changeLogs.appointmentId, apptIds))
          .orderBy(desc(changeLogs.createdAt))
      : [];

  const logsByApptId = new Map<string, ChangeLogDTO[]>();
  for (const log of apptLogRows) {
    const dto: ChangeLogDTO = {
      id: log.id,
      appointmentId: log.appointmentId,
      action: log.action as "BOOKED" | "RESCHEDULED" | "CANCELLED",
      oldStartTime: log.oldStartTime ? toKarachiIso(log.oldStartTime) : null,
      newStartTime: log.newStartTime ? toKarachiIso(log.newStartTime) : null,
      oldDisplay: log.oldStartTime
        ? formatShortClinicDateTime(log.oldStartTime)
        : null,
      newDisplay: log.newStartTime
        ? formatShortClinicDateTime(log.newStartTime)
        : null,
      performedByName: log.performedByName,
      performedByRole: log.performedByRole,
      createdAt: log.createdAt.toISOString(),
      createdAtDisplay: formatShortClinicDateTime(log.createdAt),
    };
    const list = logsByApptId.get(log.appointmentId) ?? [];
    list.push(dto);
    logsByApptId.set(log.appointmentId, list);
  }

  const recentFeedRows = await db
    .select({
      log: changeLogs,
      doctorName: doctors.name,
      patientName: users.name,
    })
    .from(changeLogs)
    .innerJoin(appointments, eq(changeLogs.appointmentId, appointments.id))
    .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
    .innerJoin(users, eq(appointments.patientId, users.id))
    .orderBy(desc(changeLogs.createdAt))
    .limit(50);

  const recentFeed: ChangeLogDTO[] = recentFeedRows.map((row) => ({
    id: row.log.id,
    appointmentId: row.log.appointmentId,
    action: row.log.action as "BOOKED" | "RESCHEDULED" | "CANCELLED",
    oldStartTime: row.log.oldStartTime
      ? toKarachiIso(row.log.oldStartTime)
      : null,
    newStartTime: row.log.newStartTime
      ? toKarachiIso(row.log.newStartTime)
      : null,
    oldDisplay: row.log.oldStartTime
      ? formatShortClinicDateTime(row.log.oldStartTime)
      : null,
    newDisplay: row.log.newStartTime
      ? formatShortClinicDateTime(row.log.newStartTime)
      : null,
    performedByName: row.log.performedByName,
    performedByRole: row.log.performedByRole,
    doctorName: row.doctorName,
    patientName: row.patientName,
    createdAt: row.log.createdAt.toISOString(),
    createdAtDisplay: formatShortClinicDateTime(row.log.createdAt),
  }));

  const mappedAppointments: AdminAppointmentDTO[] = apptRows.map((row) => ({
    ...mapAppointmentRow(row.appointment, {
      name: row.doctorName,
      speciality: row.speciality,
    }),
    patientName: row.patientName,
    patientEmail: row.patientEmail,
    changeLogs: logsByApptId.get(row.appointment.id) ?? [],
  }));

  return {
    appointments: mappedAppointments,
    changeLogs: recentFeed,
  };
}

export async function getDoctorAppointments(
  doctorUserId: string
): Promise<DoctorAppointmentsResult | null> {
  const [docRow] = await db
    .select()
    .from(doctors)
    .where(eq(doctors.userId, doctorUserId))
    .limit(1);

  if (!docRow) return null;
  const doctor = mapDoctorRow(docRow);

  const rows = await db
    .select({
      appointment: appointments,
      patientName: users.name,
      patientEmail: users.email,
    })
    .from(appointments)
    .innerJoin(users, eq(appointments.patientId, users.id))
    .where(
      and(
        eq(appointments.doctorId, doctor.id),
        eq(appointments.status, "BOOKED")
      )
    )
    .orderBy(asc(appointments.startTime));

  return {
    doctor,
    appointments: rows.map((row) => ({
      ...mapAppointmentRow(row.appointment, doctor),
      patientName: row.patientName,
      patientEmail: row.patientEmail,
    })),
  };
}
