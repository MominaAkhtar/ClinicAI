import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ShifaCare – AI Clinic Booking Assistant",
  description:
    "Manage, book, and reschedule clinic appointments effortlessly with the ShifaCare AI Assistant.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#F7F9FC] text-[#263445]">
        {children}
      </body>
    </html>
  );
}
