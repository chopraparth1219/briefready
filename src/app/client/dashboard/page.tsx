"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock3, FileText, Loader2, Plus } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useStoredSession } from "@/lib/auth";
import { formatSpecialtyLabel } from "@/lib/checklists";
import type { BriefRecord } from "@/lib/types";

function requestStatus(status: BriefRecord["status"]): string {
  if (status === "draft") return "Draft — not sent";
  if (status === "locked") return "Completed";
  if (status === "pending_client") return "Submitted — awaiting review";
  if (status === "needs_info") return "Freelancer needs information";
  if (status === "accepted") return "Accepted";
  if (status === "declined") return "Declined";
  if (status === "in_progress") return "In progress";
  if (status === "completed") return "Completed";
  return "Submitted";
}

export default function ClientDashboardPage() {
  const session = useStoredSession();
  const [requests, setRequests] = useState<BriefRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session?.role !== "client") {
      return;
    }

    fetch("/api/client/requests", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load your requests.");
        setRequests(data.requests ?? []);
      })
      .catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : "Could not load your requests.");
      })
      .finally(() => setLoading(false));
  }, [session?.id, session?.role]);

  return (
    <div className="min-h-screen flex flex-col bg-[#08090c] text-[#f2f4f7]">
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <div className="flex flex-col justify-between gap-5 border-b border-white/10 pb-7 sm:flex-row sm:items-end">
          <div>
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#9aa4af]">Client Portal</span>
            <h1 className="mt-2 font-serif text-4xl">My Project Requests</h1>
            <p className="mt-2 text-sm text-[#f2f4f7]/65">Your drafts and submitted requests are saved to your account.</p>
          </div>
          {session?.role === "client" ? (
            <Link href="/client/request" className="btn-luxury inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-xs font-semibold uppercase tracking-widest">
              <Plus className="h-4 w-4" /> New Request
            </Link>
          ) : null}
        </div>

        {!session || session.role !== "client" ? (
          <div className="glass-panel mt-10 rounded-3xl p-10 text-center">
            <h2 className="font-serif text-2xl">Sign in to see your requests</h2>
            <p className="mt-2 text-sm text-[#f2f4f7]/65">Create a client account to save drafts and track submitted requests.</p>
            <Link href="/login/client?redirect=%2Fclient%2Fdashboard" className="btn-luxury-outline mt-5 inline-flex rounded-full px-5 py-2.5 text-xs uppercase tracking-widest">Client sign in</Link>
          </div>
        ) : loading ? (
          <div className="mt-16 flex items-center justify-center gap-3 text-sm text-[#f2f4f7]/60">
            <Loader2 className="h-5 w-5 animate-spin text-[#d5dae0]" /> Loading your requests...
          </div>
        ) : error ? (
          <div className="glass-panel mt-10 rounded-3xl p-8 text-sm text-red-200">{error}</div>
        ) : requests.length === 0 ? (
          <div className="glass-panel mt-10 rounded-3xl p-10 text-center">
            <FileText className="mx-auto h-8 w-8 text-[#d5dae0]" />
            <h2 className="mt-4 font-serif text-2xl">No requests yet</h2>
            <p className="mt-2 text-sm text-[#f2f4f7]/65">Start a request. Your work is saved as a draft while you fill it in.</p>
            <Link href="/client/request" className="btn-luxury mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs uppercase tracking-widest">Start a request <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {requests.map((request) => (
              <article key={request.id} className="glass-card flex flex-col justify-between rounded-2xl p-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full border border-[#d5dae0]/35 bg-[#d5dae0]/10 px-3 py-1 text-[10px] uppercase tracking-widest text-[#d5dae0]">
                      {requestStatus(request.status)}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-[#f2f4f7]/45"><Clock3 className="h-3 w-3" />{new Date(request.updated_at).toLocaleDateString()}</span>
                  </div>
                  <h2 className="mt-4 font-serif text-2xl">{request.title}</h2>
                  <p className="mt-1 text-xs text-[#9aa4af]">{formatSpecialtyLabel(request.specialty, request.project_type)}</p>
                  <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm leading-relaxed text-[#f2f4f7]/60">
                    {request.source_text || "Add your project details to this draft."}
                  </p>
                </div>
                <Link
                  href={request.status === "draft" ? `/client/request?draft=${request.id}` : `/client/brief/${request.id}`}
                  className="btn-luxury-outline mt-5 inline-flex w-fit items-center gap-2 rounded-full px-4 py-2 text-[11px] uppercase tracking-widest"
                >
                  {request.status === "draft" ? "Continue draft" : "Open request"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
