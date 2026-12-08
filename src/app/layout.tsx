import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady — Clear project briefs",
  description:
    "Turn client messages into clear project briefs, focused follow-up questions, and a shared project summary.",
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
