import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getRedirectForRole, getSessionUser } from "@/lib/auth";

async function SessionRedirect() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  redirect(getRedirectForRole(user.role));
  return null;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
            <span className="h-4 w-4 rounded-full border-2 border-teal-700 border-t-transparent animate-spin" />
            <span>Loading ShifaCare Family Clinic...</span>
          </div>
        </main>
      }
    >
      <SessionRedirect />
    </Suspense>
  );
}
