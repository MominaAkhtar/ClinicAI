"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import type { LoginCredentials } from "@/types";

interface LoginFormProps {
  onSubmit?: (credentials: LoginCredentials) => Promise<void> | void;
  isLoading?: boolean;
  errorMessage?: string | null;
  defaultEmail?: string;
}

export function LoginForm({
  onSubmit,
  isLoading: externalLoading,
  errorMessage: externalError,
  defaultEmail = "",
}: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [internalLoading, setInternalLoading] = useState(false);
  const [internalError, setInternalError] = useState<string | null>(null);

  const loading = externalLoading ?? internalLoading;
  const error = externalError !== undefined ? externalError : internalError;

  const handleFormSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setInternalError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password.trim()) {
      setInternalError("Please enter both your email address and password.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setInternalError("Please enter a valid email address.");
      return;
    }

    if (onSubmit) {
      try {
        setInternalLoading(true);
        await onSubmit({
          email: trimmedEmail,
          password,
          rememberMe,
        });
      } catch (err) {
        setInternalError(
          err instanceof Error
            ? err.message
            : "Unable to sign in right now. Please try again.",
        );
      } finally {
        setInternalLoading(false);
      }
      return;
    }

    // Frontend UI preview fallback when /api/auth/login is not yet implemented
    setInternalLoading(true);
    setTimeout(() => {
      setInternalLoading(false);
      router.push("/patient");
    }, 650);
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-[#E5EAF0] bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6">
        <h2 className="text-2xl font-semibold tracking-tight text-[#172D49]">
          Welcome Back
        </h2>
        <p className="mt-1.5 text-sm text-[#718096]">
          Sign in to access your patient dashboard.
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#DC5555]/30 bg-[#DC5555]/8 px-3.5 py-3 text-sm text-[#DC5555]"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
        {/* Email Input */}
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-sm font-medium text-[#263445]"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail
              size={17}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#718096]"
              aria-hidden="true"
            />
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (internalError) setInternalError(null);
              }}
              placeholder="ayesha.siddiqui@shifacare.pk"
              disabled={loading}
              className="w-full rounded-xl border border-[#E5EAF0] bg-[#F7F9FC]/60 py-2.5 pl-10 pr-3.5 text-sm text-[#263445] placeholder:text-[#718096]/70 transition-colors focus:border-[#4B91C8] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#4B91C8]/15 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
        </div>

        {/* Password Input */}
        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-sm font-medium text-[#263445]"
          >
            Password
          </label>
          <div className="relative">
            <Lock
              size={17}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#718096]"
              aria-hidden="true"
            />
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (internalError) setInternalError(null);
              }}
              placeholder="Enter your password"
              disabled={loading}
              className="w-full rounded-xl border border-[#E5EAF0] bg-[#F7F9FC]/60 py-2.5 pl-10 pr-11 text-sm text-[#263445] placeholder:text-[#718096]/70 transition-colors focus:border-[#4B91C8] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#4B91C8]/15 disabled:cursor-not-allowed disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={loading}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#718096] transition-colors hover:bg-[#EAF2FA] hover:text-[#24476A] focus-visible:outline-2 focus-visible:outline-[#4B91C8]"
            >
              {showPassword ? (
                <EyeOff size={17} aria-hidden="true" />
              ) : (
                <Eye size={17} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Remember me & Forgot password */}
        <div className="flex items-center justify-between pt-0.5 text-sm">
          <label className="inline-flex cursor-pointer items-center gap-2 select-none text-[#263445]">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={loading}
              className="h-4 w-4 rounded border-[#E5EAF0] accent-[#24476A]"
            />
            <span className="text-xs font-medium text-[#718096] sm:text-sm">
              Remember me
            </span>
          </label>

          <span className="cursor-default text-xs font-medium text-[#4B91C8] sm:text-sm">
            Forgot password?
          </span>
        </div>

        {/* Primary Sign In Button */}
        <button
          type="submit"
          disabled={loading}
          className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#24476A] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#172D49] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B91C8] disabled:cursor-not-allowed disabled:opacity-75"
        >
          {loading ? (
            <>
              <Loader2 size={17} className="animate-spin" aria-hidden="true" />
              <span>Signing in...</span>
            </>
          ) : (
            <span>Sign In</span>
          )}
        </button>
      </form>

      <div className="mt-6 border-t border-[#E5EAF0] pt-4 text-center">
        <p className="text-xs text-[#718096]">
          Protected patient portal · ShifaCare Family Clinic
        </p>
      </div>
    </div>
  );
}
