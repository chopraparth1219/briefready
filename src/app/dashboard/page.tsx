"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  ExternalLink,
  Copy,
  Check,
  Clock,
  Lock,
  Sparkles,
  Loader2,
  Radio,
  BellRing,
  Pencil,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { GlassPasteBox } from "@/components/GlassPasteBox";
import { saveStoredSession, useClientHydrated, useStoredSession } from "@/lib/auth";
import { formatSpecialtyLabel } from "@/lib/checklists";
import type { BriefRecord } from "@/lib/types";

export default function DashboardPage() {
  const router = useRouter();
  const session = useStoredSession();
  const sessionReady = useClientHydrated();
  const activeSpecialty =
    session?.role === "freelancer"
      ? formatSpecialtyLabel(session.specialty, session.niche ?? undefined)
      : undefined;

  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);
  const [editingSpec, setEditingSpec] = useState(false);
  const [specInput, setSpecInput] = useState("");
  const [savingSpec, setSavingSpec] = useState(false);

  const loadBriefs = useCallback(async () => {
    try {
      const res = await fetch("/api/briefs", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load your briefs.");
      if (Array.isArray(data.briefs)) {
        setBriefs(data.briefs);
      }
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load your briefs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!sessionReady) return;
    if (session?.role === "client") {
      router.replace("/client/dashboard");
      return;
    }
    if (!session) return;

    void Promise.resolve().then(loadBriefs);

    // Real-time SSE sync so any client data change immediately updates the dashboard
    const eventSource = new EventSource("/api/events");
    eventSource.onopen = () => setLiveConnected(true);
    eventSource.onmessage = (evt) => {
      try {
        const payload = JSON.parse(evt.data);
        if (
          payload.type === "brief_created" ||
          payload.type === "brief_updated" ||
          payload.type === "brief_locked"
        ) {
          loadBriefs();
        }
      } catch {
        // ignore heartbeat parse
      }
    };
    eventSource.onerror = () => setLiveConnected(false);

    // Fallback focus + 6s polling for multi-worker / serverless compatibility
    const onFocus = () => loadBriefs();
    window.addEventListener("focus", onFocus);
    const timer = setInterval(loadBriefs, 6000);

    return () => {
      eventSource.close();
      window.removeEventListener("focus", onFocus);
      clearInterval(timer);
    };
  }, [loadBriefs, router, session, sessionReady]);

  const handleSaveSpecialty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!specInput.trim()) return;
    setSavingSpec(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ specialty: specInput.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        saveStoredSession(data.user);
        setEditingSpec(false);
      }
    } finally {
      setSavingSpec(false);
    }
  };

  const copyClientLink = async (id: string) => {
    const url = `${window.location.origin}/client/brief/${id}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const unreadCount = briefs.filter((b) => b.unread_by_freelancer).length;
  const pendingRequestCount = briefs.filter((b) => ["pending_client", "needs_info"].includes(b.status)).length;
  const formatRequestStatus = (status: BriefRecord["status"]) => {
    const labels: Record<BriefRecord["status"], string> = {
      draft: "Draft",
      pending_client: "Pending request",
      needs_info: "Needs information",
      accepted: "Accepted",
      declined: "Declined",
      in_progress: "In progress",
      completed: "Completed",
      locked: "Brief locked",
    };
    return labels[status];
  };

  if (sessionReady && !session) {
    return (
      <div className="min-h-screen flex flex-col bg-[#08090c] text-[#f2f4f7]">
        <Navbar />
        <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-6 py-16">
          <section className="glass-panel w-full rounded-3xl p-8 text-center">
            <h1 className="font-serif text-3xl text-white">Freelancer sign-in required</h1>
            <p className="mt-2 text-sm text-white/60">Sign in to open your dashboard and assigned client briefs.</p>
            <Link href="/login/freelancer" className="btn-luxury-outline mt-6 inline-flex rounded-full px-5 py-2.5 text-xs uppercase tracking-widest">Freelancer sign in</Link>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#08090c] text-[#f2f4f7]">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <div className="animate-fade-in flex flex-col justify-between gap-6 border-b border-white/10 pb-8 md:flex-row md:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.28em] text-[#d5dae0]">
                <Sparkles className="h-3.5 w-3.5" />
                Freelancer Command Center
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] uppercase tracking-widest text-emerald-300">
                <Radio
                  className={`h-3 w-3 ${
                    liveConnected ? "animate-pulse text-emerald-400" : ""
                  }`}
                />
                {liveConnected ? "Live Client Sync" : "Auto-Sync Active"}
              </span>

              {unreadCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d5dae0]/50 bg-[#d5dae0]/15 px-3 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[#d5dae0]">
                  <BellRing className="h-3 w-3 animate-bounce" />
                  {unreadCount} Client Update{unreadCount === 1 ? "" : "s"}
                </span>
              ) : null}

              {pendingRequestCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/10 px-3 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-sky-200">
                  {pendingRequestCount} Pending Request{pendingRequestCount === 1 ? "" : "s"}
                </span>
              ) : null}
            </div>

            <h1 className="mt-2 font-serif text-4xl font-medium text-[#f2f4f7]">
              Client Requests
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#f2f4f7]/65">
              {activeSpecialty ? (
                <>
                  <span>
                    Your registered specialty:{" "}
                    <strong className="font-medium text-[#9aa4af]">
                      {activeSpecialty}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSpecInput(activeSpecialty);
                      setEditingSpec((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] uppercase tracking-widest text-[#d5dae0] hover:bg-white/10"
                  >
                    <Pencil className="h-2.5 w-2.5" />
                    Edit
                  </button>
                </>
              ) : (
                <span>
                  Live briefs synced automatically whenever clients update details or approve assumptions.
                </span>
              )}
            </div>

            {editingSpec ? (
              <form
                onSubmit={handleSaveSpecialty}
                className="mt-3 flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  value={specInput}
                  onChange={(e) => setSpecInput(e.target.value)}
                  placeholder="Enter your custom specialty..."
                  className="rounded-full border border-[#d5dae0]/40 bg-black/40 px-4 py-1.5 text-xs text-[#f2f4f7] outline-none focus:border-[#d5dae0]"
                />
                <button
                  type="submit"
                  disabled={savingSpec}
                  className="btn-luxury rounded-full px-4 py-1.5 text-[10px] font-semibold uppercase tracking-widest"
                >
                  {savingSpec ? "Saving..." : "Save Specialty"}
                </button>
              </form>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setShowCreate((prev) => !prev)}
            className="btn-luxury inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.22em]"
          >
            <Plus className="h-4 w-4" />
            {showCreate ? "Hide Intake Box" : "New Client Brief"}
          </button>
        </div>

        {showCreate ? (
          <div className="animate-fade-in mt-8">
            <GlassPasteBox initialSpecialty={activeSpecialty} compact />
          </div>
        ) : null}

        {loadError ? (
          <div className="glass-panel mt-12 rounded-3xl p-10 text-center">
            <h2 className="font-serif text-2xl text-[#f2f4f7]">Your briefs could not load</h2>
            <p className="mt-2 text-sm text-[#f2f4f7]/65">{loadError}</p>
            <Link href="/login/freelancer" className="btn-luxury-outline mt-5 inline-flex rounded-full px-5 py-2 text-xs uppercase tracking-widest">
              Freelancer sign in
            </Link>
          </div>
        ) : loading ? (
          <div className="mt-16 flex items-center justify-center gap-3 text-sm text-[#f2f4f7]/60">
            <Loader2 className="h-5 w-5 animate-spin text-[#d5dae0]" />
            Loading studio ledger...
          </div>
        ) : briefs.length === 0 ? (
          <div className="glass-panel mt-12 rounded-3xl p-12 text-center">
            <h2 className="font-serif text-2xl text-[#f2f4f7]">No Briefs Yet</h2>
            <p className="mt-2 text-sm text-[#f2f4f7]/65">
              Paste your first client message above to run the 4-step Anti-Hallucination Pipeline.
            </p>
          </div>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {briefs.map((brief, idx) => {
              const confirmed = brief.gaps.filter(
                (g) => g.status === "confirmed"
              ).length;
              const amber = brief.gaps.filter(
                (g) => g.status === "amber"
              ).length;
              const red = brief.gaps.filter((g) => g.status === "red").length;
              const riskHours = brief.gaps
                .filter((g) => g.status !== "confirmed")
                .reduce((acc, g) => acc + g.guess_cost_hours, 0);

              const latestChange = brief.client_changes?.[0];

              return (
                <div
                  key={brief.id}
                  style={{ animationDelay: `${idx * 60}ms` }}
                  className={`glass-card animate-fade-in rounded-2xl p-6 flex flex-col justify-between ${
                    brief.unread_by_freelancer
                      ? "border-[#d5dae0]/60 shadow-[0_0_28px_rgba(213,218,224,0.18)]"
                      : ""
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full border border-[#d5dae0]/35 bg-[#d5dae0]/10 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.2em] text-[#d5dae0]">
                        {formatSpecialtyLabel(
                          brief.specialty,
                          brief.project_type
                        )}
                      </span>

                      <div className="flex items-center gap-2">
                        {brief.unread_by_freelancer ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                            Client Updated
                          </span>
                        ) : null}

                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[10px] uppercase tracking-widest ${
                            brief.status === "locked"
                              ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-300"
                              : "border-white/15 bg-black/30 text-[#f2f4f7]/70"
                          }`}
                        >
                          {brief.status === "locked" ? (
                            <Lock className="h-3 w-3" />
                          ) : null}
                          {formatRequestStatus(brief.status)}
                        </span>
                      </div>
                    </div>

                    <h2 className="mt-4 font-serif text-2xl font-medium text-[#f2f4f7]">
                      {brief.title}
                    </h2>

                    {brief.client_name ? (
                      <p className="mt-1 text-xs text-[#9aa4af]">
                        Client: {brief.client_name}
                        {brief.client_email ? ` (${brief.client_email})` : ""}
                      </p>
                    ) : null}

                    <p className="mt-2 line-clamp-2 text-sm text-[#f2f4f7]/60">
                      {brief.source_text}
                    </p>

                    {brief.client_notes ? (
                      <div className="mt-3 rounded-xl border border-[#d5dae0]/20 bg-[#d5dae0]/5 px-3 py-2 text-xs text-[#f2f4f7]/80">
                        <span className="font-semibold text-[#d5dae0]">
                          Client Notes:{" "}
                        </span>
                        {brief.client_notes}
                      </div>
                    ) : null}

                    {latestChange ? (
                      <div className="mt-3 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
                        <span className="font-semibold">Latest Client Sync: </span>
                        {latestChange.summary}
                      </div>
                    ) : null}

                    <div className="mt-5 grid grid-cols-4 gap-2 rounded-xl border border-white/10 bg-black/30 p-3 text-center">
                      <div>
                        <div className="text-lg font-semibold text-emerald-400">
                          {confirmed}
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-[#f2f4f7]/50">
                          Green
                        </div>
                      </div>
                      <div>
                        <div className="text-lg font-semibold text-amber-400">
                          {amber}
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-[#f2f4f7]/50">
                          Amber
                        </div>
                      </div>
                      <div>
                        <div className="text-lg font-semibold text-red-400">
                          {red}
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-[#f2f4f7]/50">
                          Red
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center justify-center gap-1 text-lg font-semibold text-[#9aa4af]">
                          <Clock className="h-3.5 w-3.5" />
                          {riskHours}h
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-[#f2f4f7]/50">
                          Risk
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                    <Link
                      href={`/brief/${brief.id}`}
                      className="btn-luxury-outline inline-flex items-center gap-2 rounded-full px-5 py-2 text-[11px] font-medium uppercase tracking-widest"
                    >
                      Open Workspace
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/client/brief/${brief.id}`}
                        className="rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-[11px] uppercase tracking-wider text-[#f2f4f7]/75 hover:border-[#9aa4af]/50 hover:text-[#f2f4f7]"
                      >
                        Client View
                      </Link>
                      <button
                        type="button"
                        onClick={() => copyClientLink(brief.id)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-[11px] uppercase tracking-wider text-[#d5dae0] hover:bg-white/10"
                      >
                        {copiedId === brief.id ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Share
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
