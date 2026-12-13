"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Lock,
  MessageSquareText,
  ExternalLink,
  Loader2,
  Clock,
  ShieldCheck,
  History,
  Radio,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { SourceHighlighter } from "@/components/SourceHighlighter";
import { GapCard } from "@/components/GapCard";
import { RequestCollaboration } from "@/components/RequestCollaboration";
import { formatSpecialtyLabel } from "@/lib/checklists";
import type { BriefRecord } from "@/lib/types";

export default function FreelancerBriefWorkspacePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [brief, setBrief] = useState<BriefRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [locking, setLocking] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "open" | "confirmed">("all");
  const [copiedType, setCopiedType] = useState<"link" | "message" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchBrief = useCallback(async () => {
    if (!id) return;
    try {
      const res = await fetch(`/api/briefs/${id}`, { cache: "no-store" });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setBrief(data.brief);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Brief not found");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let active = true;

    fetch(`/api/briefs/${id}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.error) throw new Error(data.error);
        setBrief(data.brief);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Brief not found");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    // Mark unread client updates as read once the freelancer opens the workspace
    fetch(`/api/briefs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markRead: true }),
    }).catch(() => {});

    const eventSource = new EventSource("/api/events");
    eventSource.onmessage = (evt) => {
      try {
        const payload = JSON.parse(evt.data);
        if (payload.briefId === id) {
          void fetchBrief();
        }
      } catch {
        // ignore heartbeat
      }
    };

    const timer = setInterval(() => {
      void fetchBrief();
    }, 6000);
    return () => {
      active = false;
      eventSource.close();
      clearInterval(timer);
    };
  }, [id, fetchBrief]);

  const handleCopyLink = async () => {
    if (!brief) return;
    const url = `${window.location.origin}/client/brief/${brief.id}`;
    await navigator.clipboard.writeText(url);
    setCopiedType("link");
    setTimeout(() => setCopiedType(null), 2200);
  };

  const handleCopyFollowUp = async () => {
    if (!brief) return;
    const open = brief.gaps.filter((g) => g.status !== "confirmed");
    const portalUrl = `${window.location.origin}/client/brief/${brief.id}`;

    const lines = [
      `Hi${brief.client_name ? ` ${brief.client_name}` : ""},`,
      ``,
      `Thank you for sharing the details for "${brief.title}". To make sure we quote accurately with zero surprises, we audited your request and flagged ${open.length} open item${open.length === 1 ? "" : "s"}:`,
      ``,
      ...open.map(
        (g, idx) =>
          `${idx + 1}. ${g.label}\n   • Question: ${g.question_text ?? "Please confirm details."}\n   • ${g.assumption_text ?? ""}`
      ),
      ``,
      `You can approve these assumptions in one click or reply directly here: ${portalUrl}`,
    ];

    await navigator.clipboard.writeText(lines.join("\n"));
    setCopiedType("message");
    setTimeout(() => setCopiedType(null), 2200);
  };

  const handleLockAndDownloadPdf = async () => {
    if (!brief) return;
    setLocking(true);
    setLockError(null);
    try {
      if (brief.status !== "locked") {
        const res = await fetch(`/api/briefs/${brief.id}/lock`, {
          method: "POST",
        });
        const data = await res.json();
        if (!res.ok || !data.brief) throw new Error(data.error ?? "Could not lock this brief.");
        setBrief(data.brief);
      }
      const pdfResponse = await fetch(`/api/briefs/${brief.id}/lock`, { cache: "no-store" });
      if (!pdfResponse.ok) {
        const data = await pdfResponse.json().catch(() => ({}));
        throw new Error(data.error ?? "The PDF could not be created.");
      }
      const blob = await pdfResponse.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${brief.title.replace(/[^a-z0-9-_]+/gi, "-") || "brief"}-locked.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setLockError(err instanceof Error ? err.message : "Could not lock and download the brief.");
    } finally {
      setLocking(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#08090c] text-[#f2f4f7]">
        <Navbar />
        <div className="flex flex-1 items-center justify-center gap-3 text-sm text-[#f2f4f7]/65">
          <Loader2 className="h-5 w-5 animate-spin text-[#d5dae0]" />
          Loading BriefReady Workspace...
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
          <p className="mt-2 text-sm text-[#f2f4f7]/65">{error}</p>
          <Link
            href="/dashboard"
            className="btn-luxury-outline mt-6 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs uppercase tracking-widest"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const confirmedCount = brief.gaps.filter((g) => g.status === "confirmed").length;
  const amberCount = brief.gaps.filter((g) => g.status === "amber").length;
  const redCount = brief.gaps.filter((g) => g.status === "red").length;
  const riskHours = brief.gaps
    .filter((g) => g.status !== "confirmed")
    .reduce((acc, g) => acc + g.guess_cost_hours, 0);

  const visibleGaps = brief.gaps.filter((g) => {
    if (filter === "open") return g.status !== "confirmed";
    if (filter === "confirmed") return g.status === "confirmed";
    return true;
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#08090c] text-[#f2f4f7]">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-10 space-y-8">
        {/* Top Breadcrumb & Actions */}
        <div className="animate-fade-in flex flex-col justify-between gap-6 border-b border-white/10 pb-8 lg:flex-row lg:items-end">
          <div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-[#f2f4f7]/55 hover:text-[#d5dae0]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Briefs
            </Link>

            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <span className="rounded-full border border-[#d5dae0]/35 bg-[#d5dae0]/10 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.2em] text-[#d5dae0]">
                {formatSpecialtyLabel(brief.specialty, brief.project_type)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/35 px-3 py-1 text-[10px] uppercase tracking-widest text-[#f2f4f7]/75">
                <ShieldCheck className="h-3 w-3 text-[#d5dae0]" />
                {brief.llm_mode === "deepseek" ? "DeepSeek Live" : "Mock LLM Mode"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-[10px] uppercase tracking-widest text-emerald-300">
                <Radio className="h-3 w-3 animate-pulse" />
                Live Client Sync
              </span>
              {brief.status === "locked" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-[10px] uppercase tracking-widest text-emerald-300">
                  <Lock className="h-3 w-3" />
                  Version Locked
                </span>
              ) : null}
            </div>

            <h1 className="mt-3 font-serif text-3xl font-medium text-[#f2f4f7] sm:text-4xl">
              {brief.title}
            </h1>
            {brief.client_name ? (
              <p className="mt-1 text-sm text-[#9aa4af]">
                Client: {brief.client_name}
                {brief.client_email ? ` • ${brief.client_email}` : ""}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
          <button
              type="button"
              onClick={handleCopyLink}
              className="btn-luxury-outline inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[11px] font-medium uppercase tracking-widest"
            >
              {copiedType === "link" ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedType === "link" ? "Link Copied" : "Share Client Link"}
            </button>
            <button
              type="button"
              onClick={handleCopyFollowUp}
              className="btn-luxury-outline inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[11px] font-medium uppercase tracking-widest"
            >
              {copiedType === "message" ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <MessageSquareText className="h-3.5 w-3.5" />
              )}
              {copiedType === "message" ? "Message Copied" : "Copy Follow-Up"}
            </button>
            {lockError && <p role="alert" className="w-full text-right text-xs text-rose-300">{lockError}</p>}

            <Link
              href={`/client/brief/${brief.id}`}
              className="rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-[11px] font-medium uppercase tracking-widest text-[#f2f4f7]/80 hover:border-[#9aa4af]/50 hover:text-[#f2f4f7] inline-flex items-center gap-1.5"
            >
              Client Ledger
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={handleLockAndDownloadPdf}
              disabled={locking}
              className="btn-luxury inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-[11px] font-semibold uppercase tracking-[0.2em]"
            >
              {locking ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : brief.status === "locked" ? (
                <Download className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              {brief.status === "locked" ? "Download PDF" : "Lock & Export PDF"}
            </button>
          </div>
        </div>

        <RequestCollaboration brief={brief} onBriefUpdated={setBrief} />

        {/* Summary Metrics */}
        <div className="animate-fade-in-delay-1 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-card rounded-2xl p-5">
            <span className="text-[10px] uppercase tracking-[0.26em] text-emerald-400">
              Green • Confirmed
            </span>
            <div className="mt-2 font-serif text-3xl text-[#f2f4f7]">
              {confirmedCount}
            </div>
            <p className="mt-1 text-xs text-[#f2f4f7]/55">
              Verified verbatim or approved
            </p>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <span className="text-[10px] uppercase tracking-[0.26em] text-amber-400">
              Amber • Vague / Demoted
            </span>
            <div className="mt-2 font-serif text-3xl text-[#f2f4f7]">
              {amberCount}
            </div>
            <p className="mt-1 text-xs text-[#f2f4f7]/55">
              Needs exact client confirmation
            </p>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <span className="text-[10px] uppercase tracking-[0.26em] text-red-400">
              Red • Not Said
            </span>
            <div className="mt-2 font-serif text-3xl text-[#f2f4f7]">
              {redCount}
            </div>
            <p className="mt-1 text-xs text-[#f2f4f7]/55">
              Missing from client message
            </p>
          </div>

          <div className="glass-card rounded-2xl p-5 border-[#9aa4af]/30">
            <span className="text-[10px] uppercase tracking-[0.26em] text-[#9aa4af]">
              Scope Exposure
            </span>
            <div className="mt-2 flex items-center gap-2 font-serif text-3xl text-[#9aa4af]">
              <Clock className="h-6 w-6" />
              {riskHours} hrs
            </div>
            <p className="mt-1 text-xs text-[#f2f4f7]/55">
              Unresolved checklist risk hours
            </p>
          </div>
        </div>

        {/* Main Workspace Split */}
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-6">
            <SourceHighlighter
              sourceText={brief.source_text}
              verifiedQuotes={brief.verified_quotes}
            />

            {brief.client_notes ? (
              <div className="glass-panel rounded-2xl p-5">
                <span className="text-[10px] uppercase tracking-[0.25em] text-[#d5dae0]">
                  Client Notes
                </span>
                <p className="mt-2 text-sm text-[#f2f4f7]/85">
                  {brief.client_notes}
                </p>
              </div>
            ) : null}

            {brief.client_changes && brief.client_changes.length > 0 ? (
              <div className="glass-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-emerald-400">
                  <History className="h-3.5 w-3.5" />
                  Live Client Change Audit
                </div>
                <div className="space-y-2.5">
                  {brief.client_changes.map((chg) => (
                    <div
                      key={chg.id}
                      className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs"
                    >
                      <p className="text-[#f2f4f7]/90">{chg.summary}</p>
                      <p className="mt-1 text-[10px] text-[#f2f4f7]/45">
                        {new Date(chg.timestamp).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] uppercase tracking-[0.26em] text-[#d5dae0]">
                  Deterministic Niche Audit
                </span>
                <h2 className="font-serif text-2xl text-[#f2f4f7]">
                  Three-Colour Checklist ({visibleGaps.length})
                </h2>
              </div>

              <div className="flex rounded-full border border-white/15 bg-black/35 p-1">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "open", label: "Red & Amber" },
                    { id: "confirmed", label: "Confirmed" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-full px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-widest transition-all ${
                      filter === tab.id
                        ? "bg-gradient-to-r from-[#d5dae0] to-[#9aa4af] text-[#08090c]"
                        : "text-[#f2f4f7]/65 hover:text-[#f2f4f7]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {visibleGaps.map((gap) => (
                <GapCard key={gap.id} gap={gap} />
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
