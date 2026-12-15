"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Clock,
  RefreshCw,
  Stethoscope,
} from "lucide-react";

export interface PatientAppointment {
  id: string;
  status: string;
  doctorName?: string;
  speciality?: string;
  specialty?: string;
  doctor?: {
    name?: string;
    speciality?: string;
    specialty?: string;
  };
  date?: string;
  time?: string;
  startTime?: string;
  dateTime?: string;
  displayDateTime?: string;
  reason?: string | null;
}

export interface MyAppointmentsPanelProps {
  refreshTrigger: number;
}

const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const SHORT_MONTHS = [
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

function formatCompactAppointmentDateTime(appt: PatientAppointment): string {
  if (appt.displayDateTime && appt.displayDateTime.trim()) {
    return appt.displayDateTime.trim();
  }

  const rawDate = appt.date || appt.dateTime;
  const rawTime = appt.time || appt.startTime;

  if (!rawDate) {
    return rawTime || "Scheduled";
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(rawDate.trim());
  if (!isoMatch) {
    return rawTime ? `${rawDate}, ${rawTime}` : rawDate;
  }

  const year = Number(isoMatch[1]);
  const month = Number(isoMatch[2]);
  const day = Number(isoMatch[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  if (Number.isNaN(utcDate.getTime())) {
    return rawTime ? `${rawDate}, ${rawTime}` : rawDate;
  }

  const weekday = SHORT_WEEKDAYS[utcDate.getUTCDay()];
  const dayStr = String(day).padStart(2, "0");
  const monthStr = SHORT_MONTHS[utcDate.getUTCMonth()];
  const timeMatch =
    rawTime ||
    (/T(\d{2}:\d{2})/.exec(rawDate)?.[1] ?? undefined);

  return timeMatch
    ? `${weekday} ${dayStr} ${monthStr} ${year}, ${timeMatch}`
    : `${weekday} ${dayStr} ${monthStr} ${year}`;
}

function getSignature(appt: PatientAppointment): string {
  return `${appt.status}|${appt.date ?? ""}|${appt.time ?? appt.startTime ?? ""}|${appt.displayDateTime ?? ""}`;
}

export default function MyAppointmentsPanel({
  refreshTrigger,
}: MyAppointmentsPanelProps) {
  const [appointments, setAppointments] = useState<PatientAppointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [highlightedIds, setHighlightedIds] = useState<Set<string>>(new Set());

  const hasLoadedOnceRef = useRef(false);
  const previousSignaturesRef = useRef<Map<string, string>>(new Map());
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyAppointmentsPayload = useCallback(
    (
      payload:
        | PatientAppointment[]
        | { appointments?: PatientAppointment[] }
    ) => {
      const list = Array.isArray(payload)
        ? payload
        : Array.isArray(payload.appointments)
          ? payload.appointments
          : [];

      const bookedOnly = list.filter(
        (item) => (item.status || "").toUpperCase() === "BOOKED"
      );

      if (hasLoadedOnceRef.current) {
        const changedIds = new Set<string>();
        for (const item of bookedOnly) {
          const prevSig = previousSignaturesRef.current.get(item.id);
          const nextSig = getSignature(item);
          if (!prevSig || prevSig !== nextSig) {
            changedIds.add(item.id);
          }
        }
        if (changedIds.size > 0) {
          setHighlightedIds(changedIds);
          if (highlightTimerRef.current) {
            clearTimeout(highlightTimerRef.current);
          }
          highlightTimerRef.current = setTimeout(() => {
            setHighlightedIds(new Set());
          }, 2200);
        }
      }

      const nextMap = new Map<string, string>();
      for (const item of bookedOnly) {
        nextMap.set(item.id, getSignature(item));
      }
      previousSignaturesRef.current = nextMap;
      hasLoadedOnceRef.current = true;
      setError(null);
      setAppointments(bookedOnly);
    },
    []
  );

  const fetchAppointments = useCallback(async () => {
    try {
      const response = await fetch("/api/appointments/mine", {
        cache: "no-store",
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(body.error || "Unable to load appointments.");
      }

      const payload = (await response.json()) as
        | PatientAppointment[]
        | { appointments?: PatientAppointment[] };

      applyAppointmentsPayload(payload);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load appointments."
      );
    } finally {
      setIsLoading(false);
    }
  }, [applyAppointmentsPayload]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/appointments/mine", {
          cache: "no-store",
        });

        if (!response.ok) {
          const body = (await response.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(body.error || "Unable to load appointments.");
        }

        const payload = (await response.json()) as
          | PatientAppointment[]
          | { appointments?: PatientAppointment[] };

        if (!cancelled) {
          applyAppointmentsPayload(payload);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not load appointments."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [applyAppointmentsPayload, refreshTrigger]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  return (
    <section
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      aria-labelledby="my-appointments-heading"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h2
            id="my-appointments-heading"
            className="text-base font-semibold text-slate-900"
          >
            My Appointments
          </h2>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsLoading(true);
            void fetchAppointments();
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          title="Refresh appointments"
        >
          <RefreshCw
            className={`h-3 w-3 ${isLoading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      <div className="mt-4">
        {isLoading && appointments.length === 0 ? (
          <div className="space-y-3">
            <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
            <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <div className="flex-1">
              <p>{error}</p>
              <button
                type="button"
                onClick={() => {
                  setIsLoading(true);
                  void fetchAppointments();
                }}
                className="mt-1.5 font-semibold text-rose-900 underline"
              >
                Try again
              </button>
            </div>
          </div>
        ) : appointments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-7 text-center">
            <Stethoscope
              className="mx-auto h-6 w-6 text-slate-400"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No upcoming appointments yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Ask the assistant on the left to book your visit.
            </p>
          </div>
        ) : (
          <ul className="space-y-3" data-testid="appointments-list">
            {appointments.map((appt) => {
              const doctorName =
                appt.doctorName || appt.doctor?.name || "Clinic Doctor";
              const speciality =
                appt.speciality ||
                appt.specialty ||
                appt.doctor?.speciality ||
                appt.doctor?.specialty;
              const isHighlighted = highlightedIds.has(appt.id);

              return (
                <li
                  key={appt.id}
                  className={`rounded-xl border p-3.5 transition-all duration-300 ${
                    isHighlighted
                      ? "border-teal-500 bg-teal-50/50 ring-2 ring-teal-500/40 animate-appointment-highlight"
                      : "border-slate-200 bg-slate-50/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {doctorName}
                      </p>
                      {speciality && (
                        <p className="text-xs font-medium text-slate-500">
                          {speciality}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                      BOOKED
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <Clock
                      className="h-3.5 w-3.5 text-teal-700"
                      aria-hidden="true"
                    />
                    <span>{formatCompactAppointmentDateTime(appt)}</span>
                  </div>

                  {appt.reason && (
                    <p className="mt-1.5 text-xs text-slate-600">
                      <span className="font-medium text-slate-700">Reason: </span>
                      {appt.reason}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
