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
        {/* Ambient Animated Background Image */}
        <div
          className="animate-ken-burns absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: "url('/images/hero-bg.jpg')",
          }}
        />
        {/* Moody Warm Espresso & Charcoal Gradient Overlay */}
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
              Turn vague client inquiries into a strict three-colour specification and a measurable{" "}
              <span className="font-medium text-[#d4af37]">Assumption Ledger</span>. Zero AI guesswork—every confirmed item is verified verbatim and synced live.
            </p>

            <div className="animate-fade-in-delay-2 mt-7 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/login/freelancer"
                className="btn-luxury-outline rounded-full px-6 py-2.5 text-[11px] font-medium uppercase tracking-[0.22em]"
              >
                Freelancer Studio Sign-In
              </Link>
              <Link
                href="/client/request"
                className="btn-luxury rounded-full px-6 py-2.5 text-[11px] font-semibold uppercase tracking-[0.22em]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  Client: Choose Specialty
                </span>
              </Link>
              <Link
                href="/login/client"
                className="rounded-full border border-white/15 bg-white/5 px-6 py-2.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#f8f5f2]/80 backdrop-blur-md transition-all duration-300 hover:border-[#e69c5d]/50 hover:text-[#f8f5f2]"
              >
                Client Portal Login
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
            The Three-Colour Protocol
          </span>
          <h2 className="mt-2 font-serif text-3xl font-medium text-[#f8f5f2] sm:text-4xl">
            Every Sentence Audited. Every Gap Priced.
          </h2>
        </RevealOnScroll>

        <div className="grid gap-6 md:grid-cols-3">
          <RevealOnScroll delayMs={60}>
            <div className="glass-card h-full rounded-2xl p-7">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <span className="text-[11px] uppercase tracking-[0.25em] text-emerald-400">
                Green • Confirmed
              </span>
              <h3 className="mt-2 font-serif text-xl text-[#f8f5f2]">
                Verbatim Verified
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#f8f5f2]/65">
                Never trusted blindly from an LLM. Marked confirmed only when the exact substring exists verbatim inside the client&apos;s raw message.
              </p>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delayMs={160}>
            <div className="glass-card h-full rounded-2xl p-7">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/10 text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <span className="text-[11px] uppercase tracking-[0.25em] text-amber-400">
                Amber • Vague / Demoted
              </span>
              <h3 className="mt-2 font-serif text-xl text-[#f8f5f2]">
                Anti-Hallucination Shield
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#f8f5f2]/65">
                Non-committal phrases (&ldquo;soonish&rdquo;, &ldquo;TBD&rdquo;) or any LLM quote that fails exact substring verification is auto-demoted to Amber.
              </p>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delayMs={260}>
            <div className="glass-card h-full rounded-2xl p-7">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-red-400/30 bg-red-500/10 text-red-400">
                <XCircle className="h-5 w-5" />
              </div>
              <span className="text-[11px] uppercase tracking-[0.25em] text-red-400">
                Red • Not Said
              </span>
              <h3 className="mt-2 font-serif text-xl text-[#f8f5f2]">
                Custom Specialty Audit
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#f8f5f2]/65">
                Deterministic server code checks every freelancer&apos;s custom specialty, ranks missing items by risk hours, and drafts clear default assumptions.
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
                  Real-Time Client Assumption Ledger
                </h4>
                <p className="mt-1 text-sm text-[#f8f5f2]/65">
                  Whenever a client edits details, approves an assumption, or updates an answer, the freelancer&apos;s dashboard updates instantaneously with a full change audit.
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
                  Version Lock &amp; PDF Contract Snapshot
                </h4>
                <p className="mt-1 text-sm text-[#f8f5f2]/65">
                  Lock the final brief into an immutable version and export an executive BriefReady PDF specification before writing a single line of work.
                </p>
              </div>
            </div>
          </RevealOnScroll>
        </div>
      </section>
    </div>
  );
}
