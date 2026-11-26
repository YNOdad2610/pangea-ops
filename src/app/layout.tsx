import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pangea Ops",
  description: "Pangea's internal boards and CRM",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-800 antialiased">{children}</body>
    </html>
  );
}
