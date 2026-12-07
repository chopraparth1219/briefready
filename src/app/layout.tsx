import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady — Zero-Hallucination Client Intake & Assumption Ledger",
  description:
    "Transform vague client requests into a strict three-colour brief with verbatim verification and a measurable Assumption Ledger.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-[#1a1512] text-[#f8f5f2] selection:bg-[#d4af37]/30 selection:text-[#f8f5f2]">
        {children}
      </body>
    </html>
  );
}
