import { sql } from "drizzle-orm";
import {
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull(), // 'PATIENT' | 'RECEPTION' | 'DOCTOR'
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const doctors = pgTable("doctors", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  speciality: text("speciality").notNull(),
  workingDays: integer("working_days").array().notNull(), // ISO weekdays: Mon=1 .. Sun=7
  startHour: integer("start_hour").notNull(), // 24h PKT
  endHour: integer("end_hour").notNull(), // 24h PKT
});

export const appointments = pgTable(
  "appointments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    doctorId: uuid("doctor_id")
      .notNull()
      .references(() => doctors.id, { onDelete: "cascade" }),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    startTime: timestamp("start_time", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("BOOKED"), // 'BOOKED' | 'CANCELLED'
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("uniq_doctor_booked_slot")
      .on(table.doctorId, table.startTime)
      .where(sql`${table.status} = 'BOOKED'`),
  ]
);

export const changeLogs = pgTable("change_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  appointmentId: uuid("appointment_id")
    .notNull()
    .references(() => appointments.id, { onDelete: "cascade" }),
  action: text("action").notNull(), // 'BOOKED' | 'RESCHEDULED' | 'CANCELLED'
  oldStartTime: timestamp("old_start_time", { withTimezone: true }),
  newStartTime: timestamp("new_start_time", { withTimezone: true }),
  performedByName: text("performed_by_name").notNull(),
  performedByRole: text("performed_by_role").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const chatMessages = pgTable("chat_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  patientId: uuid("patient_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // 'user' | 'assistant'
  content: text("content").notNull(),
  metadata: jsonb("metadata").$type<{ proposalId?: string }>(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const pendingProposals = pgTable("pending_proposals", {
  id: uuid("id").defaultRandom().primaryKey(),
  patientId: uuid("patient_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  action: text("action").notNull(), // 'CREATE' | 'RESCHEDULE' | 'CANCEL'
  appointmentId: uuid("appointment_id").references(() => appointments.id, {
    onDelete: "set null",
  }),
  doctorId: uuid("doctor_id")
    .notNull()
    .references(() => doctors.id, { onDelete: "cascade" }),
  oldStartTime: timestamp("old_start_time", { withTimezone: true }),
  newStartTime: timestamp("new_start_time", { withTimezone: true }),
  reason: text("reason"),
  status: text("status").notNull().default("PENDING"), // 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED'
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
