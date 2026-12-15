"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  ChevronDown,
  ChevronUp,
  Lock,
  Mail,
  Stethoscope,
} from "lucide-react";

const DEMO_ACCOUNTS = [
  { role: "Patient", name: "Bilal", email: "bilal@shifacare.example" },
  { role: "Patient", name: "Usama", email: "usama@shifacare.example" },
  { role: "Patient", name: "Rabia", email: "rabia@shifacare.example" },
  { role: "Patient", name: "Hira Siddiqui", email: "hira@shifacare.example" },
  { role: "Reception", name: "Front Desk", email: "reception@shifacare.example" },
  { role: "Doctor", name: "Dr. Nadia Rehman", email: "nadia@shifacare.example" },
  { role: "Doctor", name: "Dr. Kashif", email: "kashif@shifacare.example" },
  { role: "Doctor", name: "Dr. Amna", email: "amna@shifacare.example" },
] as const;

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [clinicDate, setClinicDate] = useState<string | null>(null);
  const [showDemoAccounts, setShowDemoAccounts] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadClinicContext() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { clinicDate?: string };
        if (!cancelled && data.clinicDate) {
          setClinicDate(data.clinicDate);
        }
      } catch {
        // Ignore non-fatal clinic date fetch errors on login screen
      }
    }
    void loadClinicContext();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;

    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        redirectTo?: string;
      };

      if (!response.ok) {
        setError(data.error || "Invalid email or password.");
        setIsSubmitting(false);
        return;
      }

      const target = data.redirectTo || "/patient";
      router.push(target);
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        {/* Branding & Clinic Date */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-sm">
            <Stethoscope className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            ShifaCare Family Clinic
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            AI Clinic Booking Assistant &bull; Islamabad
          </p>

          <div
            className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1 text-xs font-semibold text-teal-800"
            data-testid="login-clinic-date"
          >
            <Calendar className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>
              {clinicDate ? `Clinic date: ${clinicDate}` : "Loading clinic date..."}
            </span>
          </div>
        </div>

        {/* Login Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-900">Sign in</h2>
            <p className="mt-1 text-sm text-slate-500">
              Enter your clinic account email and password to continue.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@shifacare.example"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? (
                <>
                  <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>
          </form>
        </div>

        {/* Collapsible Demo Accounts Reference */}
        <div className="rounded-xl border border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => setShowDemoAccounts((prev) => !prev)}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-600 transition hover:text-slate-900"
          >
            <span>Demo accounts reference</span>
            {showDemoAccounts ? (
              <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
            )}
          </button>

          {showDemoAccounts && (
            <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <p className="mb-2.5 text-slate-500">
                Click an email to populate the email field. Standard password:{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-800">
                  Demo123!
                </code>
              </p>
              <div className="grid gap-1.5">
                {DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => {
                      setEmail(acct.email);
                      setError(null);
                    }}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-left transition hover:border-teal-200 hover:bg-teal-50/50"
                  >
                    <span className="font-medium text-slate-800">
                      {acct.name}{" "}
                      <span className="text-[11px] font-normal text-slate-500">
                        ({acct.role})
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-teal-700">
                      {acct.email}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
