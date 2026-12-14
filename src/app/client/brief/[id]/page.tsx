"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { AssumptionLedger } from "@/components/AssumptionLedger";
import { RequestCollaboration } from "@/components/RequestCollaboration";
import { useClientHydrated, useStoredSession } from "@/lib/auth";
import { formatSpecialtyLabel } from "@/lib/checklists";
import { hasFreelancerAccepted } from "@/lib/brief-workflow";
import type { BriefRecord } from "@/lib/types";

export default function ClientBriefWorkspacePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const session = useStoredSession();

  const [brief, setBrief] = useState<BriefRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sessionReady = useClientHydrated();

  useEffect(() => {
    if (!sessionReady) return;
    if (!id) return;
    if (session?.role !== "client" && session?.role !== "freelancer") {
      return;
    }
    fetch(`/api/briefs/${id}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setError(null);
        setBrief(data.brief);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Brief not found")
      );
  }, [id, session?.id, session?.role, sessionReady]);

  if (!sessionReady || ((session?.role === "client" || session?.role === "freelancer") && !brief && !error)) {
    return (
      <div className="min-h-screen flex flex-col bg-[#08090c] text-[#f2f4f7]">
        <Navbar />
        <div className="flex flex-1 items-center justify-center gap-3 text-sm text-[#f2f4f7]/65">
          <Loader2 className="h-5 w-5 animate-spin text-[#d5dae0]" />
          Preparing your Assumption Ledger...
        </div>
      </div>
    );
  }

  if (error || !brief) {
    return (
      <div className="min-h-screen flex flex-col bg-[#08090c] text-[#f2f4f7]">
        <Navbar />
        <div className="mx-auto max-w-xl px-6 py-24 text-center">
          <h1 className="font-serif text-3xl">Brief Not Found</h1>
          <p className="mt-2 text-sm text-[#f2f4f7]/65">{!session ? "Sign in to the client account that owns this request." : error}</p>
          <Link
            href={session?.role === "freelancer" ? "/dashboard" : "/login/client?redirect=" + encodeURIComponent("/client/brief/" + id)}
            className="btn-luxury-outline mt-6 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs uppercase tracking-widest"
          >
            {session?.role === "freelancer" ? "Back to Freelancer Dashboard" : "Return to Client Login"}
          </Link>
        </div>
      </div>
    );
  }

  const confirmedCount = brief.gaps.filter((g) => g.status === "confirmed").length;
  const totalCount = brief.gaps.length;
  const pct = totalCount > 0 ? Math.round((confirmedCount / totalCount) * 100) : 0;
  const canContactFreelancer = hasFreelancerAccepted(brief);

  return (
    <div className="min-h-screen flex flex-col bg-[#08090c] text-[#f2f4f7]">
      <Navbar />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12 space-y-8">
        {/* Client Header */}
        <div className="glass-panel animate-fade-in rounded-3xl p-7 sm:p-9">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.26em] text-[#d5dae0]">
                <Sparkles className="h-3.5 w-3.5" />
                {session?.role === "freelancer" ? "Client View · Read Only" : "Client Approval Workspace"} •{" "}
                {formatSpecialtyLabel(brief.specialty, brief.project_type)}
              </span>
              <h1 className="mt-2 font-serif text-3xl font-medium text-[#f2f4f7] sm:text-4xl">
                {brief.title}
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-[#f2f4f7]/65">
                {session?.role === "freelancer"
                  ? "This is the client’s view of the brief. You can review the questions and answers here; editing is disabled."
                  : "Your answers, messages, and approved assumptions stay with this request and are shared with its freelancer."}
              </p>
            </div>

            <div className="shrink-0 rounded-2xl border border-white/15 bg-black/35 px-6 py-4 text-center min-w-[165px]">
              <div className="flex items-center justify-center gap-2 text-xs uppercase tracking-widest text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Clarity Score
              </div>
              <div className="mt-1 font-serif text-3xl text-[#f2f4f7]">
                {confirmedCount} / {totalCount}
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#d5dae0] to-emerald-400 transition-all duration-700"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-white/10 bg-[#0b0d10]/75 p-4">
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.24em] text-[#f2f4f7]/50">
              <ShieldCheck className="h-3.5 w-3.5 text-[#d5dae0]" />
              Original Client Request On Record
            </div>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#f2f4f7]/75">
              {brief.source_text}
            </p>
          </div>
        </div>

        {session?.role === "client" && brief.assigned_freelancer ? (
          <section className="glass-panel rounded-2xl p-5 sm:p-6" aria-label="Assigned freelancer">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-[#d5dae0]"><UserRound className="h-4 w-4" /> Your freelancer</p>
                <h2 className="mt-2 font-serif text-2xl text-white">{brief.assigned_freelancer.name}</h2>
                <p className="mt-1 text-sm text-white/60">{brief.assigned_freelancer.specialty}</p>
              </div>
              {canContactFreelancer && brief.assigned_freelancer.email ? (
                <a href={`mailto:${brief.assigned_freelancer.email}`} className="inline-flex items-center gap-2 break-all rounded-full border border-[#d5dae0]/25 px-4 py-2.5 text-sm text-[#d5dae0] hover:bg-white/5"><Mail className="h-4 w-4 shrink-0" />{brief.assigned_freelancer.email}</a>
              ) : <span className="text-xs text-white/45">Their email will be shown after they accept.</span>}
            </div>
            <a href="#project-chat" className="mt-4 inline-flex items-center gap-2 text-xs text-[#d5dae0] hover:text-white">Ask a question in the private project chat <Sparkles className="h-3.5 w-3.5" /></a>
          </section>
        ) : null}

        <RequestCollaboration brief={brief} onBriefUpdated={setBrief} readOnly={session?.role === "freelancer"} />

        {/* Interactive Assumption Ledger */}
        <AssumptionLedger brief={brief} onUpdated={setBrief} readOnly={session?.role === "freelancer"} />
      </main>
    </div>
  );
}
