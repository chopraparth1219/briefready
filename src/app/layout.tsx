import type { Metadata } from "next";
import { StartupIntro } from "@/components/StartupIntro";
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
      <body className="min-h-full flex flex-col bg-[#08090c] text-[#f2f4f7] selection:bg-[#d5dae0]/30 selection:text-[#f2f4f7]">
        <StartupIntro />
        {children}
      </body>
    </html>
  );
}
