"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { AssumptionLedger } from "@/components/AssumptionLedger";
import { useStoredSession } from "@/lib/auth";
import { formatSpecialtyLabel } from "@/lib/checklists";
import type { BriefRecord } from "@/lib/types";

export default function ClientBriefWorkspacePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const session = useStoredSession();

  const [brief, setBrief] = useState<BriefRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    fetch(`/api/briefs/${id}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setBrief(data.brief);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Brief not found")
      )
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#1a1512] text-[#f8f5f2]">
        <Navbar />
        <div className="flex flex-1 items-center justify-center gap-3 text-sm text-[#f8f5f2]/65">
          <Loader2 className="h-5 w-5 animate-spin text-[#d4af37]" />
          Preparing your Assumption Ledger...
        </div>
      </div>
    );
  }

  if (error || !brief) {
    return (
      <div className="min-h-screen flex flex-col bg-[#1a1512] text-[#f8f5f2]">
        <Navbar />
        <div className="mx-auto max-w-xl px-6 py-24 text-center">
          <h1 className="font-serif text-3xl">Brief Not Found</h1>
          <p className="mt-2 text-sm text-[#f8f5f2]/65">{error}</p>
          <Link
            href="/login/client"
            className="btn-luxury-outline mt-6 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs uppercase tracking-widest"
          >
            Return to Client Login
          </Link>
        </div>
      </div>
    );
  }

  const confirmedCount = brief.gaps.filter((g) => g.status === "confirmed").length;
  const totalCount = brief.gaps.length;
  const pct = totalCount > 0 ? Math.round((confirmedCount / totalCount) * 100) : 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#1a1512] text-[#f8f5f2]">
      <Navbar />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12 space-y-8">
        {!session ? (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#d4af37]/30 bg-[#d4af37]/10 p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5 text-xs text-[#f8f5f2]/85">
              <UserCheck className="h-4 w-4 text-[#d4af37]" />
              <span>
                Reviewing as guest. Sign in to associate your approvals with your client account.
              </span>
            </div>
            <Link
              href={`/login/client?redirect=/client/brief/${brief.id}`}
              className="btn-luxury-outline shrink-0 rounded-full px-4 py-1.5 text-[11px] font-medium uppercase tracking-widest"
            >
              Client Sign In
            </Link>
          </div>
        ) : null}

        {/* Client Header */}
        <div className="glass-panel animate-fade-in rounded-3xl p-7 sm:p-9">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.26em] text-[#d4af37]">
                <Sparkles className="h-3.5 w-3.5" />
                Client Approval Workspace •{" "}
                {formatSpecialtyLabel(brief.specialty, brief.project_type)}
              </span>
              <h1 className="mt-2 font-serif text-3xl font-medium text-[#f8f5f2] sm:text-4xl">
                {brief.title}
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-[#f8f5f2]/65">
                Any edits you save here—including contact details, notes, or approved assumptions—update your freelancer&apos;s dashboard in real time.
              </p>
            </div>

            <div className="shrink-0 rounded-2xl border border-white/15 bg-black/35 px-6 py-4 text-center min-w-[165px]">
              <div className="flex items-center justify-center gap-2 text-xs uppercase tracking-widest text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Clarity Score
              </div>
              <div className="mt-1 font-serif text-3xl text-[#f8f5f2]">
                {confirmedCount} / {totalCount}
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#d4af37] to-emerald-400 transition-all duration-700"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-white/10 bg-[#120e0c]/75 p-4">
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.24em] text-[#f8f5f2]/50">
              <ShieldCheck className="h-3.5 w-3.5 text-[#d4af37]" />
              Original Client Request On Record
            </div>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#f8f5f2]/75">
              {brief.source_text}
            </p>
          </div>
        </div>

        {/* Interactive Assumption Ledger */}
        <AssumptionLedger brief={brief} onUpdated={setBrief} />
      </main>
    </div>
  );
}
