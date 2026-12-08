"use client";

import React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  Lock,
  FileText,
  Sparkles,
} from "lucide-react";
import { GlassPasteBox } from "./GlassPasteBox";
import { RevealOnScroll } from "./RevealOnScroll";

export function CinematicHero() {
  return (
    <div className="relative flex flex-col overflow-hidden">
      {/* Full-Screen Cinematic Hero */}
      <section className="relative flex min-h-[92vh] items-center justify-center overflow-hidden px-6 py-20">
        {/* Decorative web development workspace illustration */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_72%_42%,rgba(42,94,111,0.34),transparent_42%)]" />
          <div className="absolute right-[-7rem] top-[12%] hidden w-[58%] rotate-[-5deg] opacity-45 blur-[0.2px] lg:block">
            <div className="overflow-hidden rounded-2xl border border-[#8bc8d4]/25 bg-[#101b22]/80 shadow-[0_30px_120px_rgba(0,0,0,0.55)]">
              <div className="flex h-11 items-center gap-2 border-b border-white/10 px-4">
                <span className="h-2.5 w-2.5 rounded-full bg-[#e69c5d]/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#d4af37]/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-300/70" />
                <span className="ml-4 rounded-md bg-white/5 px-4 py-1 text-[10px] tracking-wide text-white/40">studio.example / preview</span>
              </div>
              <div className="grid min-h-[330px] grid-cols-[1.1fr_0.9fr]">
                <div className="space-y-4 border-r border-white/10 p-7 font-mono text-[11px] leading-6 text-[#d5e2e3]/65">
                  <div><span className="text-[#e69c5d]">const</span> project = <span className="text-[#d4af37]">&#123;</span></div>
                  <div className="pl-5">pages: <span className="text-emerald-300">[&quot;home&quot;, &quot;work&quot;]</span>,</div>
                  <div className="pl-5">design: <span className="text-emerald-300">&quot;responsive&quot;</span>,</div>
                  <div className="pl-5">launch: <span className="text-emerald-300">&quot;ready to ship&quot;</span></div>
                  <div><span className="text-[#d4af37]">&#125;</span>;</div>
                  <div className="mt-8 h-2 w-4/5 rounded bg-[#8bc8d4]/20" />
                  <div className="h-2 w-3/5 rounded bg-white/10" />
                  <div className="h-2 w-2/3 rounded bg-white/10" />
                </div>
                <div className="flex flex-col justify-between p-6">
                  <div className="rounded-xl border border-white/10 bg-[#f8f5f2]/5 p-5">
                    <div className="mb-4 h-2 w-20 rounded bg-[#d4af37]/60" />
                    <div className="h-3 w-4/5 rounded bg-white/45" />
                    <div className="mt-2 h-3 w-3/5 rounded bg-white/25" />
                    <div className="mt-5 h-20 rounded-lg bg-gradient-to-br from-[#254e5b]/80 via-[#496d6d]/45 to-[#d4af37]/20" />
                    <div className="mt-4 h-7 w-24 rounded-full bg-[#d4af37]/60" />
                  </div>
                  <div className="flex gap-3">
                    <div className="h-14 flex-1 rounded-lg border border-white/10 bg-white/5" />
                    <div className="h-14 flex-1 rounded-lg border border-white/10 bg-white/5" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* Dark overlay keeps the text easy to read */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#1a1512]/88 via-[#1a1512]/62 to-[#1a1512]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1a1512]/92 via-[#1a1512]/55 to-transparent" />

        {/* Pulsing Warm Gold Ambient Aura */}
        <div className="animate-pulse-aura pointer-events-none absolute -top-28 left-1/2 h-96 w-[44rem] -translate-x-1/2 rounded-full bg-[#d4af37]/14 blur-[130px]" />

        <div className="relative z-10 mx-auto w-full max-w-5xl">
          <div className="animate-fade-in text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#d4af37]/40 bg-white/5 px-4 py-1.5 backdrop-blur-md">
              <ShieldCheck className="h-3.5 w-3.5 text-[#d4af37]" />
              <span className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#e69c5d]">
                Deterministic Scope Protection
              </span>
            </div>

            <h1 className="font-serif text-5xl font-semibold tracking-[0.18em] text-[#f8f5f2] sm:text-7xl md:text-8xl">
              <span className="gold-gradient-text">BRIEFREADY</span>
            </h1>

            <p className="animate-fade-in-delay-1 mx-auto mt-5 max-w-2xl text-base font-light leading-relaxed text-[#f8f5f2]/80 sm:text-lg">
              Turn client messages into clear project briefs. See what is agreed, what is missing, and what needs an answer.
            </p>

            <div className="animate-fade-in-delay-2 mt-7 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/login/freelancer"
                className="btn-luxury-outline rounded-full px-6 py-2.5 text-[11px] font-medium uppercase tracking-[0.22em]"
              >
                Freelancer sign in
              </Link>
              <Link
                href="/client/request"
                className="btn-luxury rounded-full px-6 py-2.5 text-[11px] font-semibold uppercase tracking-[0.22em]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  Start a client request
                </span>
              </Link>
              <Link
                href="/login/client"
                className="rounded-full border border-white/15 bg-white/5 px-6 py-2.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#f8f5f2]/80 backdrop-blur-md transition-all duration-300 hover:border-[#e69c5d]/50 hover:text-[#f8f5f2]"
              >
                Client sign in
              </Link>
            </div>
          </div>

          {/* Floating Glassmorphism Paste-Box */}
          <div className="animate-fade-in-delay-3 animate-float-subtle mx-auto mt-10 max-w-3xl">
            <GlassPasteBox />
          </div>
        </div>
      </section>

      {/* Three-Colour Protocol & Engine Architecture */}
      <section className="mx-auto w-full max-w-6xl px-6 py-20">
        <RevealOnScroll className="mb-12 text-center">
          <span className="text-[11px] uppercase tracking-[0.3em] text-[#d4af37]">
            How it works
          </span>
          <h2 className="mt-2 font-serif text-3xl font-medium text-[#f8f5f2] sm:text-4xl">
            Clear briefs. Fewer surprises.
          </h2>
        </RevealOnScroll>

        <div className="grid gap-6 md:grid-cols-3">
          <RevealOnScroll delayMs={60}>
            <div className="glass-card h-full rounded-2xl p-7">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <span className="text-[11px] uppercase tracking-[0.25em] text-emerald-400">
                Confirmed
              </span>
              <h3 className="mt-2 font-serif text-xl text-[#f8f5f2]">
                Details you shared
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#f8f5f2]/65">
                We show the details found in the client&apos;s message so everyone can see what is already agreed.
              </p>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delayMs={160}>
            <div className="glass-card h-full rounded-2xl p-7">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/10 text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <span className="text-[11px] uppercase tracking-[0.25em] text-amber-400">
                Needs a quick check
              </span>
              <h3 className="mt-2 font-serif text-xl text-[#f8f5f2]">
                Clear follow-up questions
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#f8f5f2]/65">
                Vague details are flagged, then the client gets a focused question to clear them up.
              </p>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delayMs={260}>
            <div className="glass-card h-full rounded-2xl p-7">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-red-400/30 bg-red-500/10 text-red-400">
                <XCircle className="h-5 w-5" />
              </div>
              <span className="text-[11px] uppercase tracking-[0.25em] text-red-400">
                Still missing
              </span>
              <h3 className="mt-2 font-serif text-xl text-[#f8f5f2]">
                Important details
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#f8f5f2]/65">
                The brief highlights missing project details and suggests a starting point when the client is unsure.
              </p>
            </div>
          </RevealOnScroll>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <RevealOnScroll delayMs={100}>
            <div className="glass-card h-full rounded-2xl p-7 flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d4af37]/30 bg-[#d4af37]/10 text-[#d4af37]">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-serif text-lg text-[#f8f5f2]">
                  Client updates
                </h4>
                <p className="mt-1 text-sm text-[#f8f5f2]/65">
                  New answers and changes are saved to the freelancer&apos;s brief so they can review the latest details.
                </p>
              </div>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delayMs={200}>
            <div className="glass-card h-full rounded-2xl p-7 flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e69c5d]/30 bg-[#e69c5d]/10 text-[#e69c5d]">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-serif text-lg text-[#f8f5f2]">
                  Save and share the final brief
                </h4>
                <p className="mt-1 text-sm text-[#f8f5f2]/65">
                  Save a final version and download a PDF summary before work begins.
                </p>
              </div>
            </div>
          </RevealOnScroll>
        </div>
      </section>
    </div>
  );
}
