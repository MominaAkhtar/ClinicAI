import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";

export type UserRole = "PATIENT" | "RECEPTION" | "DOCTOR";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export const SESSION_COOKIE_NAME = "shifacare_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
const DEV_FALLBACK_JWT_SECRET =
  "shifacare-dev-only-insecure-secret-change-in-production";

let warnedMissingSecret = false;

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    if (!warnedMissingSecret && process.env.NODE_ENV !== "production") {
      warnedMissingSecret = true;
      console.warn(
        "[auth] JWT_SECRET is not set; using local development fallback secret."
      );
    }
    return new TextEncoder().encode(DEV_FALLBACK_JWT_SECRET);
  }
  return new TextEncoder().encode(secret);
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export function getRedirectForRole(role: UserRole): string {
  switch (role) {
    case "PATIENT":
      return "/patient";
    case "RECEPTION":
      return "/reception";
    case "DOCTOR":
      return "/doctor";
    default:
      return "/login";
  }
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  if (!password || !passwordHash) return false;
  return bcrypt.compare(password, passwordHash);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecretKey());
}

function isValidRole(value: unknown): value is UserRole {
  return value === "PATIENT" || value === "RECEPTION" || value === "DOCTOR";
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    const id = typeof payload.sub === "string" ? payload.sub : "";
    const email = typeof payload.email === "string" ? payload.email : "";
    const name = typeof payload.name === "string" ? payload.name : "";
    const role = payload.role;

    if (!id || !email || !name || !isValidRole(role)) {
      return null;
    }

    return { id, email, name, role };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function getClinicDateString(): string {
  const envDate = process.env.CLINIC_TODAY?.trim();
  if (envDate && /^\d{4}-\d{2}-\d{2}$/.test(envDate)) {
    return envDate;
  }
  return "2026-12-15";
}

export function getClinicDisplayDate(): string {
  const dateStr = getClinicDateString();
  const [yearStr, monthStr, dayStr] = dateStr.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(utcDate.getTime())) {
    return "Tue 15 Dec 2026";
  }

  const weekday = WEEKDAYS[utcDate.getUTCDay()];
  const dayPadded = String(utcDate.getUTCDate()).padStart(2, "0");
  const monthName = MONTHS[utcDate.getUTCMonth()];
  return `${weekday} ${dayPadded} ${monthName} ${utcDate.getUTCFullYear()}`;
}
