import { pathToFileURL } from "node:url";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { db, getPool } from "./index";
import {
  appointments,
  changeLogs,
  chatMessages,
  doctors,
  pendingProposals,
  users,
} from "./schema";

const DEMO_USERS = [
  {
    email: "reception@shifacare.example",
    name: "Clinic Reception",
    role: "RECEPTION",
  },
  {
    email: "bilal@shifacare.example",
    name: "Bilal Hassan",
    role: "PATIENT",
  },
  {
    email: "usama@shifacare.example",
    name: "Usama Tariq",
    role: "PATIENT",
  },
  {
    email: "rabia@shifacare.example",
    name: "Rabia Anwar",
    role: "PATIENT",
  },
  {
    email: "hira@shifacare.example",
    name: "Hira Siddiqui",
    role: "PATIENT",
  },
  {
    email: "nadia@shifacare.example",
    name: "Dr. Nadia Rehman",
    role: "DOCTOR",
  },
  {
    email: "kashif@shifacare.example",
    name: "Dr. Kashif Mir",
    role: "DOCTOR",
  },
  {
    email: "amna@shifacare.example",
    name: "Dr. Amna Farooq",
    role: "DOCTOR",
  },
] as const;

const DEMO_DOCTORS = [
  {
    userEmail: "nadia@shifacare.example",
    name: "Dr. Nadia Rehman",
    speciality: "General Physician",
    workingDays: [1, 2, 3, 4, 5],
    startHour: 10,
    endHour: 13,
  },
  {
    userEmail: "kashif@shifacare.example",
    name: "Dr. Kashif Mir",
    speciality: "Dentist",
    workingDays: [1, 3, 5],
    startHour: 15,
    endHour: 18,
  },
  {
    userEmail: "amna@shifacare.example",
    name: "Dr. Amna Farooq",
    speciality: "Paediatrician (children)",
    workingDays: [2, 4],
    startHour: 11,
    endHour: 14,
  },
] as const;

const SEED_APPOINTMENTS = [
  {
    patientEmail: "bilal@shifacare.example",
    doctorEmail: "nadia@shifacare.example",
    startTimeIso: "2026-12-17T11:00:00+05:00",
    reason: "General checkup",
  },
  {
    patientEmail: "usama@shifacare.example",
    doctorEmail: "kashif@shifacare.example",
    startTimeIso: "2026-12-16T16:00:00+05:00",
    reason: "Dental checkup",
  },
  {
    patientEmail: "rabia@shifacare.example",
    doctorEmail: "amna@shifacare.example",
    startTimeIso: "2026-12-17T11:00:00+05:00",
    reason: "Child checkup (for her child)",
  },
] as const;

export async function ensurePartialUniqueIndex(): Promise<void> {
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS uniq_doctor_booked_slot
    ON appointments (doctor_id, start_time)
    WHERE status = 'BOOKED';
  `);
}

export async function resetDemoData(): Promise<{
  usersCount: number;
  doctorsCount: number;
  appointmentsCount: number;
}> {
  await ensurePartialUniqueIndex();

  const passwordHash = await bcrypt.hash("Demo123!", 10);

  return db.transaction(async (tx) => {
    await tx.delete(changeLogs);
    await tx.delete(pendingProposals);
    await tx.delete(chatMessages);
    await tx.delete(appointments);

    const userIdByEmail = new Map<string, string>();
    for (const userSpec of DEMO_USERS) {
      const normalizedEmail = userSpec.email.toLowerCase();
      const [upsertedUser] = await tx
        .insert(users)
        .values({
          email: normalizedEmail,
          passwordHash,
          name: userSpec.name,
          role: userSpec.role,
        })
        .onConflictDoUpdate({
          target: users.email,
          set: {
            passwordHash,
            name: userSpec.name,
            role: userSpec.role,
          },
        })
        .returning({ id: users.id, email: users.email });

      userIdByEmail.set(upsertedUser.email, upsertedUser.id);
    }

    const doctorIdByEmail = new Map<string, string>();
    for (const docSpec of DEMO_DOCTORS) {
      const doctorUserId = userIdByEmail.get(docSpec.userEmail);
      if (!doctorUserId) {
        throw new Error(`Missing doctor user for ${docSpec.userEmail}`);
      }

      const [existingDoc] = await tx
        .select({ id: doctors.id })
        .from(doctors)
        .where(eq(doctors.userId, doctorUserId))
        .limit(1);

      if (existingDoc) {
        await tx
          .update(doctors)
          .set({
            name: docSpec.name,
            speciality: docSpec.speciality,
            workingDays: [...docSpec.workingDays],
            startHour: docSpec.startHour,
            endHour: docSpec.endHour,
          })
          .where(eq(doctors.id, existingDoc.id));
        doctorIdByEmail.set(docSpec.userEmail, existingDoc.id);
      } else {
        const [byName] = await tx
          .select({ id: doctors.id })
          .from(doctors)
          .where(eq(doctors.name, docSpec.name))
          .limit(1);

        if (byName) {
          await tx
            .update(doctors)
            .set({
              userId: doctorUserId,
              speciality: docSpec.speciality,
              workingDays: [...docSpec.workingDays],
              startHour: docSpec.startHour,
              endHour: docSpec.endHour,
            })
            .where(eq(doctors.id, byName.id));
          doctorIdByEmail.set(docSpec.userEmail, byName.id);
        } else {
          const [insertedDoc] = await tx
            .insert(doctors)
            .values({
              userId: doctorUserId,
              name: docSpec.name,
              speciality: docSpec.speciality,
              workingDays: [...docSpec.workingDays],
              startHour: docSpec.startHour,
              endHour: docSpec.endHour,
            })
            .returning({ id: doctors.id });
          doctorIdByEmail.set(docSpec.userEmail, insertedDoc.id);
        }
      }
    }

    for (const apptSpec of SEED_APPOINTMENTS) {
      const patientId = userIdByEmail.get(apptSpec.patientEmail);
      const doctorId = doctorIdByEmail.get(apptSpec.doctorEmail);
      if (!patientId || !doctorId) {
        throw new Error(
          `Missing patient or doctor ID for seeded appointment (${apptSpec.patientEmail})`
        );
      }

      await tx.insert(appointments).values({
        doctorId,
        patientId,
        startTime: new Date(apptSpec.startTimeIso),
        status: "BOOKED",
        reason: apptSpec.reason,
      });
    }

    return {
      usersCount: DEMO_USERS.length,
      doctorsCount: DEMO_DOCTORS.length,
      appointmentsCount: SEED_APPOINTMENTS.length,
    };
  });
}

async function runCli() {
  const { config } = await import("dotenv");
  config({ path: ".env.local" });
  config();

  try {
    const summary = await resetDemoData();
    console.log(
      `[seed] Demo data reset complete: ${summary.usersCount} users, ${summary.doctorsCount} doctors, ${summary.appointmentsCount} booked appointments.`
    );
  } finally {
    await getPool().end();
  }
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  runCli().catch((err) => {
    console.error("[seed] Failed:", err);
    process.exit(1);
  });
}
