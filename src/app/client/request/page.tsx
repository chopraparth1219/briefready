"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, Loader2, Save, ShieldAlert, Users } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useStoredSession } from "@/lib/auth";
import type { SpecialtySummary } from "@/lib/types";

interface DraftPayload {
  freelancerId: string;
  specialty: string;
  title: string;
  sourceText: string;
}

function snapshotDraft(payload: DraftPayload): string {
  return JSON.stringify(payload);
}

function ClientRequestContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const session = useStoredSession();
  const requestedDraftId = searchParams.get("draft") ?? "";
  const initialSpecialty = searchParams.get("specialty") ?? "";

  const [specialties, setSpecialties] = useState<SpecialtySummary[]>([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState(initialSpecialty);
  const [selectedFreelancerId, setSelectedFreelancerId] = useState("");
  const [title, setTitle] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [draftId, setDraftId] = useState(requestedDraftId);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const draftIdRef = useRef<string | undefined>(requestedDraftId || undefined);
  const savedSnapshotRef = useRef("");
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  const queueDraftSave = useCallback((payload: DraftPayload): Promise<string | null> => {
    let resultId: string | null = null;
    const snapshot = snapshotDraft(payload);
    const task = saveQueueRef.current.then(async () => {
      if (snapshot === savedSnapshotRef.current && draftIdRef.current) {
        resultId = draftIdRef.current;
        return;
      }

      setSaving(true);
      setSaveState("saving");
      try {
        const response = await fetch("/api/client/requests", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, id: draftIdRef.current }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not save your draft.");
        draftIdRef.current = data.draft.id;
        setDraftId(data.draft.id);
        savedSnapshotRef.current = snapshot;
        setSaveState("saved");
        resultId = data.draft.id;
        setError(null);
      } catch (saveError) {
        setSaveState("error");
        setError(saveError instanceof Error ? saveError.message : "Could not save your draft.");
      } finally {
        setSaving(false);
      }
    });
    saveQueueRef.current = task;
    return task.then(() => resultId);
  }, []);

  useEffect(() => {
    if (session?.role !== "client") {
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function loadForm() {
      setLoading(true);
      try {
        const response = await fetch("/api/specialties", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load freelancers.");
        const list: SpecialtySummary[] = data.specialties ?? [];
        if (cancelled) return;
        setSpecialties(list);

        if (requestedDraftId) {
          const requestResponse = await fetch("/api/client/requests", { cache: "no-store" });
          const requestData = await requestResponse.json();
          if (!requestResponse.ok) throw new Error(requestData.error || "Could not load your saved request.");
          const draft = (requestData.requests ?? []).find((item: { id: string }) => item.id === requestedDraftId);
          if (!draft || draft.status !== "draft") throw new Error("That saved draft could not be found.");
          if (cancelled) return;
          setTitle(draft.title === "Untitled request" ? "" : draft.title);
          setSourceText(draft.source_text ?? "");
          setSelectedSpecialty(draft.specialty);
          setSelectedFreelancerId(draft.freelancer_id);
          const payload = {
            freelancerId: draft.freelancer_id,
            specialty: draft.specialty,
            title: draft.title === "Untitled request" ? "" : draft.title,
            sourceText: draft.source_text ?? "",
          };
          savedSnapshotRef.current = snapshotDraft(payload);
        } else {
          const match = list.find((item) => item.specialty.toLowerCase() === initialSpecialty.toLowerCase()) ?? list[0];
          if (match) {
            setSelectedSpecialty(match.specialty);
            setSelectedFreelancerId(match.freelancers[0]?.id ?? "");
          }
        }
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load your request form.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadForm();
    return () => { cancelled = true; };
  }, [session?.id, session?.role, requestedDraftId, initialSpecialty]);

  useEffect(() => {
    if (session?.role !== "client" || !selectedFreelancerId || (!title.trim() && !sourceText.trim())) return;
    const payload = { freelancerId: selectedFreelancerId, specialty: selectedSpecialty, title, sourceText };
    if (snapshotDraft(payload) === savedSnapshotRef.current) return;
    const timer = window.setTimeout(() => { void queueDraftSave(payload); }, 700);
    return () => window.clearTimeout(timer);
  }, [session?.role, selectedFreelancerId, selectedSpecialty, title, sourceText, queueDraftSave]);

  const activeSpecialty = specialties.find((item) => item.specialty === selectedSpecialty);
  const currentPayload = (): DraftPayload => ({
    freelancerId: selectedFreelancerId,
    specialty: selectedSpecialty,
    title,
    sourceText,
  });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedFreelancerId) {
      setError("Choose a freelancer before submitting your request.");
      return;
    }
    if (sourceText.trim().length < 10) {
      setError("Describe your project in at least 10 characters.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const id = await queueDraftSave(currentPayload());
      if (!id) throw new Error("Your draft could not be saved. Please try again.");
      const response = await fetch(`/api/client/requests/${id}/submit`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not submit your request.");
      router.push(`/client/brief/${id}`);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit your request.");
      setSubmitting(false);
    }
  };

  const saveLabel = saving || saveState === "saving"
    ? "Saving draft…"
    : saveState === "saved" && draftId
      ? "Draft saved to your account"
      : saveState === "error"
        ? "Draft could not save"
        : "Your draft saves automatically";

  return (
    <div className="min-h-screen flex flex-col bg-[#1a1512] text-[#f8f5f2]">
      <Navbar />
      <main className="flex-1 px-6 py-12">
        {session?.role !== "client" ? (
          <div className="glass-panel mx-auto mt-12 max-w-xl rounded-3xl p-10 text-center">
            <h1 className="font-serif text-3xl">Sign in to save your request</h1>
            <p className="mt-3 text-sm text-[#f8f5f2]/65">Your project draft and submitted requests are kept in your client account.</p>
            <Link href={`/login/client?redirect=${encodeURIComponent(`/client/request${requestedDraftId ? `?draft=${requestedDraftId}` : ""}`)}`} className="btn-luxury mt-6 inline-flex rounded-full px-6 py-3 text-xs uppercase tracking-widest">
              Client sign in / create account
            </Link>
          </div>
        ) : loading ? (
          <div className="flex justify-center py-20 text-sm text-[#f8f5f2]/60"><Loader2 className="mr-2 h-5 w-5 animate-spin text-[#d4af37]" /> Loading your request...</div>
        ) : (
          <div className="mx-auto w-full max-w-5xl space-y-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="text-[11px] uppercase tracking-[0.25em] text-[#e69c5d]">New project request</span>
                <h1 className="mt-2 font-serif text-4xl">Tell us what you need</h1>
                <p className="mt-2 text-sm text-[#f8f5f2]/65">We save your draft to your account as you work. The freelancer sees it after you submit.</p>
              </div>
              <Link href="/client/dashboard" className="text-xs uppercase tracking-widest text-[#d4af37] hover:text-[#f8f5f2]">My requests</Link>
            </div>

            <form onSubmit={handleSubmit} className="glass-panel space-y-6 rounded-3xl p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.22em] text-[#d4af37]">Your client account</span>
                  <p className="mt-1 text-sm">{session.name} · {session.email}</p>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#f8f5f2]/55" aria-live="polite">
                  {saveState === "saved" ? <Check className="h-4 w-4 text-emerald-400" /> : <Save className="h-4 w-4 text-[#d4af37]" />}
                  {saveLabel}
                </div>
              </div>

              {activeSpecialty && activeSpecialty.freelancers.length > 1 ? (
                <label className="block space-y-2 text-xs text-[#f8f5f2]/65">
                  <span>Choose a freelancer</span>
                  <select value={selectedFreelancerId} onChange={(event) => setSelectedFreelancerId(event.target.value)} className="w-full rounded-xl border border-white/15 bg-[#120e0c] px-4 py-3 text-sm text-[#f8f5f2]">
                    {activeSpecialty.freelancers.map((freelancer) => <option key={freelancer.id} value={freelancer.id}>{freelancer.name}</option>)}
                  </select>
                </label>
              ) : null}

              <div>
                <div className="mb-3 flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#d4af37]"><Users className="h-4 w-4" /> Available specialties</div>
                {specialties.length ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {specialties.map((specialty) => {
                      const selected = specialty.specialty === selectedSpecialty;
                      return (
                        <button key={specialty.specialty} type="button" onClick={() => { setSelectedSpecialty(specialty.specialty); setSelectedFreelancerId(specialty.freelancers[0]?.id ?? ""); }} className={`rounded-xl border p-4 text-left transition-colors ${selected ? "border-[#d4af37] bg-[#d4af37]/10" : "border-white/10 bg-black/20 hover:border-white/25"}`}>
                          <span className="flex items-center justify-between gap-2 text-sm text-[#f8f5f2]">{specialty.specialty}{selected ? <Check className="h-4 w-4 text-[#d4af37]" /> : null}</span>
                          <span className="mt-1 block text-[11px] text-[#f8f5f2]/50">{specialty.freelancerCount} available</span>
                        </button>
                      );
                    })}
                  </div>
                ) : <p className="text-sm text-[#f8f5f2]/55">No freelancers are registered yet.</p>}
              </div>

              <input type="text" value={title} onChange={(event) => setTitle(event.target.value)} onBlur={() => { if (title.trim() || sourceText.trim()) void queueDraftSave(currentPayload()); }} placeholder="Project title (optional)" className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-sm text-[#f8f5f2] placeholder:text-[#f8f5f2]/40" />
              <textarea rows={7} value={sourceText} onChange={(event) => setSourceText(event.target.value)} onBlur={() => { if (title.trim() || sourceText.trim()) void queueDraftSave(currentPayload()); }} placeholder="Describe your project. Include any goals, pages, deliverables, dates, or budget details you already know." className="w-full resize-y rounded-xl border border-white/15 bg-black/30 p-4 text-sm leading-relaxed text-[#f8f5f2] placeholder:text-[#f8f5f2]/40" />

              {error ? <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs text-red-200"><ShieldAlert className="h-4 w-4 shrink-0" />{error}</div> : null}

              <div className="flex flex-col justify-between gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center">
                <Link href="/client/dashboard" className="text-xs text-[#f8f5f2]/60 hover:text-[#f8f5f2]">Back to my requests</Link>
                <button type="submit" disabled={submitting || !selectedFreelancerId} className="btn-luxury inline-flex items-center justify-center gap-2 rounded-full px-7 py-3 text-xs font-semibold uppercase tracking-widest disabled:opacity-50">
                  {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Submitting request...</> : <>Submit request <ArrowRight className="h-4 w-4" /></>}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

export default function ClientRequestPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#1a1512] py-20 text-center text-sm text-[#f8f5f2]/60">Loading request form...</div>}>
      <ClientRequestContent />
    </Suspense>
  );
}
