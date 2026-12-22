import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "WTG | SendPulse + Meta Ads",
  description: "Dashboard de funis, números e leads do WhatsApp com dados da SendPulse e Meta Ads.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-[#f4f5f7] text-slate-900 antialiased">{children}</body>
    </html>
  );
}
