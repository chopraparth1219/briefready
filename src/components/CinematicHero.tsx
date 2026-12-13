"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  CheckCircle2,
  FileText,
  Lock,
  Sparkles,
  XCircle,
} from "lucide-react";
import { BriefMotionVisual } from "./BriefMotionVisual";
import { GlassPasteBox } from "./GlassPasteBox";
import { RevealOnScroll } from "./RevealOnScroll";
import { useStoredSession } from "@/lib/auth";

export function CinematicHero() {
  const session = useStoredSession();

  return (
    <div className="relative flex flex-col overflow-hidden">
      <section className="brief-hero-stage relative isolate flex min-h-[92svh] items-center justify-center overflow-hidden px-5 py-20 sm:px-8">
        <div className="brief-hero-warmth" aria-hidden="true" />
        <BriefMotionVisual />
        <div className="brief-hero-vignette" aria-hidden="true" />

        <div className="brief-orbit-label brief-orbit-label--left" aria-hidden="true">
          <span className="brief-orbit-index">01</span>
          <span>Client message</span>
          <span className="brief-orbit-line" />
          <span className="brief-orbit-note">raw ideas, in their own words</span>
        </div>
        <div className="brief-orbit-label brief-orbit-label--right" aria-hidden="true">
          <span className="brief-orbit-index">02</span>
          <span>Project-ready scope</span>
          <span className="brief-orbit-line" />
          <span className="brief-orbit-note">clear answers, shared by both sides</span>
        </div>
        <div className="brief-status-float" aria-hidden="true">
          <span><i className="bg-emerald-400" />Confirmed</span>
          <span><i className="bg-amber-400" />Ask</span>
          <span><i className="bg-rose-400" />Missing</span>
        </div>

        <div className="brief-hero-content relative z-10 mx-auto w-full max-w-5xl text-center">
          <div className="brief-hero-kicker mx-auto inline-flex items-center gap-2 rounded-full px-4 py-2 text-[10px] font-medium uppercase tracking-[0.24em] sm:text-[11px]">
            <Sparkles className="h-3.5 w-3.5 text-[#6be6d2]" />
            Clear scope. Confident starts.
          </div>

          <h1 className="brief-hero-title mx-auto mt-7 max-w-4xl text-4xl font-light leading-[1.08] tracking-[-0.045em] text-white sm:text-6xl md:text-7xl">
            Turn a client&apos;s idea into a brief <span>you can build.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-sm leading-7 text-white/70 sm:text-base sm:leading-8">
            BriefReady listens for what the client wants, asks the next useful question, and keeps the agreement in one shared place.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <Link href="/client/request" className="brief-cta-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.16em]">
              <Sparkles className="h-4 w-4" /> Start a client request
            </Link>
            <Link href="/login/freelancer" className="brief-cta-secondary inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3 text-[11px] font-medium uppercase tracking-[0.16em]">
              Freelancer sign in
            </Link>
            <Link href="/login/client" className="brief-cta-text inline-flex min-h-12 items-center justify-center px-4 py-3 text-[11px] font-medium uppercase tracking-[0.16em]">
              Client sign in
            </Link>
          </div>

          <div className="mt-8">
            {session?.role === "freelancer" ? (
              <div className="brief-hero-workspace mx-auto max-w-3xl text-left">
                <GlassPasteBox />
              </div>
            ) : (
              <p className="text-xs tracking-wide text-white/45">
                Clients can save a request. Freelancers can review, clarify, and agree on scope.
              </p>
            )}
          </div>

          <a href="#how-it-works" className="brief-scroll-cue mx-auto mt-12 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-white/45 transition hover:text-white/80">
            See how it works <ArrowDown className="h-3.5 w-3.5" />
          </a>
        </div>
      </section>

      <section id="how-it-works" className="brief-story-section mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <RevealOnScroll className="mb-12 text-center sm:mb-16">
          <span className="brief-section-kicker text-[10px] uppercase tracking-[0.28em]">A shared view of the work</span>
          <h2 className="mt-3 font-serif text-3xl font-medium text-white sm:text-4xl">Clear briefs. Fewer surprises.</h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-white/55">A client and freelancer see what is known, what needs a quick answer, and what has not been decided yet.</p>
        </RevealOnScroll>

        <div className="grid gap-4 md:grid-cols-3 md:gap-5">
          <RevealOnScroll delayMs={60}>
            <div className="brief-feature-card h-full rounded-2xl p-6 sm:p-7">
              <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300"><CheckCircle2 className="h-5 w-5" /></div>
              <span className="text-[10px] uppercase tracking-[0.22em] text-emerald-300">Green · Confirmed</span>
              <h3 className="mt-2 font-serif text-xl text-white">Details you shared</h3>
              <p className="mt-2 text-sm leading-6 text-white/55">See the exact details already in the client&apos;s message or confirmed by the client.</p>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delayMs={140}>
            <div className="brief-feature-card h-full rounded-2xl p-6 sm:p-7">
              <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-400/10 text-amber-300"><AlertTriangle className="h-5 w-5" /></div>
              <span className="text-[10px] uppercase tracking-[0.22em] text-amber-300">Amber · Needs a check</span>
              <h3 className="mt-2 font-serif text-xl text-white">One useful question</h3>
              <p className="mt-2 text-sm leading-6 text-white/55">The AI reads this brief and asks a focused follow-up in everyday language.</p>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delayMs={220}>
            <div className="brief-feature-card h-full rounded-2xl p-6 sm:p-7">
              <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl border border-rose-400/25 bg-rose-400/10 text-rose-300"><XCircle className="h-5 w-5" /></div>
              <span className="text-[10px] uppercase tracking-[0.22em] text-rose-300">Red · Still missing</span>
              <h3 className="mt-2 font-serif text-xl text-white">No silent guesses</h3>
              <p className="mt-2 text-sm leading-6 text-white/55">If an important detail is missing, the client sees a suggested starting point to approve or change.</p>
            </div>
          </RevealOnScroll>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 md:gap-5">
          <RevealOnScroll delayMs={100}>
            <div className="brief-feature-card flex h-full items-start gap-4 rounded-2xl p-6 sm:p-7">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#55d9cb]/25 bg-[#55d9cb]/10 text-[#76e6d7]"><FileText className="h-5 w-5" /></div>
              <div><h3 className="font-serif text-lg text-white">One project conversation</h3><p className="mt-1 text-sm leading-6 text-white/55">Client answers, freelancer updates, and private project chat stay with the request.</p></div>
            </div>
          </RevealOnScroll>
          <RevealOnScroll delayMs={180}>
            <div className="brief-feature-card flex h-full items-start gap-4 rounded-2xl p-6 sm:p-7">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#dca174]/25 bg-[#dca174]/10 text-[#e5b18a]"><Lock className="h-5 w-5" /></div>
              <div><h3 className="font-serif text-lg text-white">A final brief both can trust</h3><p className="mt-1 text-sm leading-6 text-white/55">Lock the agreed scope, export it as a PDF, and review later changes against that version.</p></div>
            </div>
          </RevealOnScroll>
        </div>
      </section>
    </div>
  );
}
