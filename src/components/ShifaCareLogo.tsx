import { HeartPulse } from "lucide-react";
import { CLINIC_SHORT_NAME } from "@/data/mockClinicData";

interface ShifaCareLogoProps {
  subtitle?: string;
  variant?: "light" | "dark";
  size?: "sm" | "md" | "lg";
}

export function ShifaCareLogo({
  subtitle,
  variant = "dark",
  size = "md",
}: ShifaCareLogoProps) {
  const iconBoxSize =
    size === "sm"
      ? "h-8 w-8 rounded-lg"
      : size === "lg"
        ? "h-11 w-11 rounded-xl"
        : "h-9 w-9 rounded-xl";

  const iconSize = size === "sm" ? 18 : size === "lg" ? 22 : 20;

  const titleColor = variant === "light" ? "text-white" : "text-[#172D49]";
  const subtitleColor =
    variant === "light" ? "text-[#EAF2FA]/85" : "text-[#718096]";
  const badgeStyle =
    variant === "light"
      ? "bg-white/15 text-white border border-white/20"
      : "bg-[#24476A] text-white shadow-xs";

  return (
    <div className="flex items-center gap-3">
      <div
        className={`flex shrink-0 items-center justify-center ${iconBoxSize} ${badgeStyle}`}
        aria-hidden="true"
      >
        <HeartPulse size={iconSize} strokeWidth={2.1} />
      </div>
      <div className="min-w-0 leading-tight">
        <span
          className={`block font-semibold tracking-tight ${
            size === "lg" ? "text-xl" : "text-lg"
          } ${titleColor}`}
        >
          {CLINIC_SHORT_NAME}
        </span>
        {subtitle ? (
          <span className={`block truncate text-xs font-medium ${subtitleColor}`}>
            {subtitle}
          </span>
        ) : null}
      </div>
    </div>
  );
}
