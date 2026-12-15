const CLINIC_TIMEZONE = "Asia/Karachi";
const DEFAULT_CLINIC_TODAY = "2026-12-15";

const WEEKDAY_MAP: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

function toDate(isoOrDate: Date | string): Date {
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date value: ${String(isoOrDate)}`);
  }
  return date;
}

function getParts(
  date: Date,
  options: Intl.DateTimeFormatOptions
): Record<string, string> {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: CLINIC_TIMEZONE,
    ...options,
  });
  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") {
      parts[part.type] = part.value;
    }
  }
  return parts;
}

export function getClinicDateString(): string {
  const raw = process.env.CLINIC_TODAY?.trim();
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }
  return DEFAULT_CLINIC_TODAY;
}

export function getClinicNow(): Date {
  return new Date(`${getClinicDateString()}T09:00:00+05:00`);
}

export function getClinicDisplayDate(): string {
  const anchor = new Date(`${getClinicDateString()}T12:00:00+05:00`);
  const parts = getParts(anchor, {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}`;
}

export function buildKarachiIso(
  dateYYYYMMDD: string,
  timeHHMM: string
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYYYYMMDD)) {
    throw new Error(`Invalid YYYY-MM-DD date: ${dateYYYYMMDD}`);
  }
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(timeHHMM.trim());
  if (!timeMatch) {
    throw new Error(`Invalid HH:MM time: ${timeHHMM}`);
  }
  const hh = Number(timeMatch[1]);
  const mm = Number(timeMatch[2]);
  const ss = Number(timeMatch[3] ?? "00");
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) {
    throw new Error(`Out-of-range time: ${timeHHMM}`);
  }
  const paddedTime = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  return `${dateYYYYMMDD}T${paddedTime}+05:00`;
}

export function getKarachiWeekday(dateYYYYMMDD: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYYYYMMDD)) {
    throw new Error(`Invalid YYYY-MM-DD date: ${dateYYYYMMDD}`);
  }
  const anchor = new Date(`${dateYYYYMMDD}T12:00:00+05:00`);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLINIC_TIMEZONE,
    weekday: "short",
  }).formatToParts(anchor);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  const isoDay = WEEKDAY_MAP[weekday];
  if (!isoDay) {
    throw new Error(`Unable to determine weekday for ${dateYYYYMMDD}`);
  }
  return isoDay;
}

export function formatClinicDateTime(isoOrDate: Date | string): string {
  const date = toDate(isoOrDate);
  const parts = getParts(date, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const hour = parts.hour === "24" ? "00" : parts.hour;
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year} at ${hour}:${parts.minute}`;
}

export function formatClinicDate(dateYYYYMMDD: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYYYYMMDD)) {
    throw new Error(`Invalid YYYY-MM-DD date: ${dateYYYYMMDD}`);
  }
  const anchor = new Date(`${dateYYYYMMDD}T12:00:00+05:00`);
  const parts = getParts(anchor, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}`;
}

export function formatShortClinicDateTime(isoOrDate: Date | string): string {
  const date = toDate(isoOrDate);
  const parts = getParts(date, {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const hour = parts.hour === "24" ? "00" : parts.hour;
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}, ${hour}:${parts.minute}`;
}

export function toKarachiDateString(isoOrDate: Date | string): string {
  const date = toDate(isoOrDate);
  const parts = getParts(date, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function toKarachiTimeString(isoOrDate: Date | string): string {
  const date = toDate(isoOrDate);
  const parts = getParts(date, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const hour = parts.hour === "24" ? "00" : parts.hour;
  return `${hour}:${parts.minute}`;
}

export function toKarachiIso(isoOrDate: Date | string): string {
  return buildKarachiIso(
    toKarachiDateString(isoOrDate),
    toKarachiTimeString(isoOrDate)
  );
}

export function addDaysYYYYMMDD(dateYYYYMMDD: string, days: number): string {
  const [y, m, d] = dateYYYYMMDD.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  const year = String(utc.getUTCFullYear()).padStart(4, "0");
  const month = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const day = String(utc.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
