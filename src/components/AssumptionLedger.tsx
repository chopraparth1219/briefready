"use client";

import React, { useState } from "react";
import {
  Check,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  Send,
  Lock,
  Pencil,
  User,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import type { BriefRecord, GapItem } from "@/lib/types";
import { sortGapsForClient } from "@/lib/checklists";

interface GapDraftState {
  answer: string;
  approveAssumption: boolean;
}

export function AssumptionLedger({
  brief,
  onUpdated,
  readOnly = false,
}: {
  brief: BriefRecord;
  onUpdated: (updated: BriefRecord) => void;
  readOnly?: boolean;
}) {
  const isLocked = brief.status === "locked";
  const orderedGaps = sortGapsForClient(brief.project_type, brief.gaps);
  const openGaps = orderedGaps.filter((g) => g.status !== "confirmed");
  const confirmedGaps = orderedGaps.filter((g) => g.status === "confirmed");

  const [clientName, setClientName] = useState(brief.client_name ?? "");
  const [clientEmail, setClientEmail] = useState(brief.client_email ?? "");
  const [clientNotes, setClientNotes] = useState(brief.client_notes ?? "");

  const [drafts, setDrafts] = useState<Record<string, GapDraftState>>({});
  const [editingConfirmedIds, setEditingConfirmedIds] = useState<
    Record<string, boolean>
  >({});
  const [freeformReply, setFreeformReply] = useState("");
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const activeQuestion = openGaps.length
    ? openGaps[Math.min(activeQuestionIndex, openGaps.length - 1)]
    : null;

  const toggleApprove = (gap: GapItem) => {
    setDrafts((prev) => {
      const current = prev[gap.id] ?? { answer: "", approveAssumption: false };
      return {
        ...prev,
        [gap.id]: {
          ...current,
          approveAssumption: !current.approveAssumption,
        },
      };
    });
  };

  const setAnswer = (gap: GapItem, answer: string) => {
    setDrafts((prev) => {
      const current = prev[gap.id] ?? { answer: "", approveAssumption: false };
      return {
        ...prev,
        [gap.id]: {
          ...current,
          answer,
          approveAssumption: answer.trim() ? false : current.approveAssumption,
        },
      };
    });
  };

  const toggleEditConfirmed = (gap: GapItem) => {
    setEditingConfirmedIds((prev) => ({
      ...prev,
      [gap.id]: !prev[gap.id],
    }));
    setDrafts((prev) => ({
      ...prev,
      [gap.id]: prev[gap.id] ?? {
        answer: gap.client_answer || gap.quote || "",
        approveAssumption: false,
      },
    }));
  };

  const profileDirty =
    clientName.trim() !== (brief.client_name ?? "").trim() ||
    clientEmail.trim() !== (brief.client_email ?? "").trim() ||
    clientNotes.trim() !== (brief.client_notes ?? "").trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked || readOnly) return;

    const gapReplies = Object.entries(drafts)
      .filter(([, v]) => v.approveAssumption || v.answer.trim().length > 0)
      .map(([gapId, v]) => ({
        gapId,
        answer: v.answer.trim() || undefined,
        approveAssumption: v.approveAssumption,
      }));

    if (gapReplies.length === 0 && !freeformReply.trim() && !profileDirty) {
      setError(
        "Update your client details, approve an assumption, or edit an answer before saving."
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch(`/api/briefs/${brief.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim(),
          clientNotes: clientNotes.trim(),
          freeformReply: freeformReply.trim() || undefined,
          gapReplies,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update brief");
      }

      setDrafts({});
      setEditingConfirmedIds({});
      setFreeformReply("");
      setMessage(
        "Saved! Your updates are now live on the freelancer's dashboard."
      );
      onUpdated(data.brief);
      setActiveQuestionIndex(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  const saveCurrentAnswerAndContinue = async () => {
    if (!activeQuestion || isLocked || readOnly) return;
    const draft = drafts[activeQuestion.id] ?? { answer: "", approveAssumption: false };
    const reply = {
      gapId: activeQuestion.id,
      answer: draft.answer.trim() || undefined,
      approveAssumption: draft.approveAssumption,
    };
    if (!reply.answer && !reply.approveAssumption) {
      setError("Add an answer or approve the suggested assumption before continuing.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/briefs/" + brief.id + "/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim(),
          clientNotes: clientNotes.trim(),
          gapReplies: [reply],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save this answer.");
      setDrafts({});
      setMessage("Answer saved. BriefReady is checking what still needs a decision.");
      onUpdated(data.brief);
      setActiveQuestionIndex(0);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this answer.");
    } finally {
      setSubmitting(false);
    }
  };

  if (readOnly) {
    return (
      <div className="space-y-6" aria-label="Read-only client brief">
        <section className="glass-panel rounded-2xl p-6">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.26em] text-[#d5dae0]">
            <User className="h-3.5 w-3.5" /> Client Profile &amp; Notes
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><span className="text-[10px] uppercase tracking-widest text-white/50">Client name</span><p className="mt-1 text-sm text-white/85">{brief.client_name || "Not provided"}</p></div>
            <div><span className="text-[10px] uppercase tracking-widest text-white/50">Client email</span><p className="mt-1 text-sm text-white/85">{brief.client_email || "Not provided"}</p></div>
            <div className="sm:col-span-2"><span className="text-[10px] uppercase tracking-widest text-white/50">Project notes</span><p className="mt-1 whitespace-pre-wrap text-sm text-white/85">{brief.client_notes || "No additional notes."}</p></div>
          </div>
        </section>
        <section className="space-y-4">
          <div><span className="text-[10px] uppercase tracking-[0.26em] text-[#9aa4af]">Client questions</span><h2 className="font-serif text-2xl text-white">Project scope</h2></div>
          <div className="flex flex-wrap gap-2 text-[10px] uppercase tracking-wider">
            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-emerald-300">Green: {confirmedGaps.length} confirmed</span>
            <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-amber-300">Yellow: {brief.gaps.filter((gap) => gap.status === "amber").length} needs clarity</span>
            <span className="rounded-full border border-red-400/30 bg-red-500/10 px-3 py-1 text-red-300">Red: {brief.gaps.filter((gap) => gap.status === "red").length} missing</span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {orderedGaps.map((gap) => {
              const confirmed = gap.status === "confirmed";
              const amber = gap.status === "amber";
              return <article key={gap.id} className={`glass-card rounded-2xl border p-5 ${confirmed ? "border-emerald-400/30" : amber ? "border-amber-400/30" : "border-red-400/30"}`}>
                <div className="flex items-center justify-between gap-2"><span className="text-[10px] uppercase tracking-widest text-white/50">{gap.category}</span><span className={`rounded-full border px-2.5 py-1 text-[10px] uppercase ${confirmed ? "border-emerald-400/30 text-emerald-300" : amber ? "border-amber-400/30 text-amber-300" : "border-red-400/30 text-red-300"}`}>{confirmed ? "Green · Confirmed" : amber ? "Yellow · Clarify" : "Red · Missing"}</span></div>
                <h3 className="mt-2 font-serif text-lg text-white">{gap.label}</h3>
                {gap.question_text ? <div className="mt-3 rounded-xl border border-white/10 bg-black/25 p-3"><span className="text-[10px] uppercase tracking-wider text-sky-200">Question</span><p className="mt-1 text-sm text-white/85">{gap.question_text}</p></div> : null}
                {gap.assumption_text ? <p className="mt-3 text-xs leading-relaxed text-white/60"><strong className="text-[#9aa4af]">Suggested assumption: </strong>{gap.assumption_text}</p> : null}
                {gap.client_answer || (confirmed && gap.quote) ? <blockquote className="mt-3 border-l-2 border-emerald-300/50 pl-3 text-xs italic text-emerald-100/80">“{gap.client_answer || gap.quote}”</blockquote> : null}
                {!confirmed && !gap.question_text && gap.quote ? <blockquote className="mt-3 border-l-2 border-amber-300/40 pl-3 text-xs italic text-white/55">“{gap.quote}”</blockquote> : null}
              </article>;
            })}
          </div>
        </section>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {isLocked ? (
        <div className="flex items-center gap-3 rounded-2xl border border-[#d5dae0]/40 bg-[#d5dae0]/10 p-4 text-sm text-[#d5dae0]">
          <Lock className="h-5 w-5 shrink-0" />
          <span>
            This brief specification is locked. Contact your studio lead if a scope amendment is required.
          </span>
        </div>
      ) : null}

      {/* Editable Client Details & Project Notes (syncs directly to Freelancer Dashboard) */}
      <section className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.26em] text-[#d5dae0]">
              <User className="h-3.5 w-3.5" />
              Client Profile &amp; Notes
            </span>
            <h2 className="mt-1 font-serif text-xl text-[#f2f4f7]">
              Your Contact &amp; Scope Details
            </h2>
          </div>
          {profileDirty ? (
            <span className="rounded-full border border-[#d5dae0]/40 bg-[#d5dae0]/15 px-3 py-1 text-[10px] uppercase tracking-widest text-[#d5dae0]">
              Unsaved Changes
            </span>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-widest text-[#f2f4f7]/60">
              Client Name
            </label>
            <input
              type="text"
              disabled={isLocked}
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-xl border border-white/15 bg-black/35 px-4 py-2.5 text-sm text-[#f2f4f7] outline-none focus:border-[#d5dae0] disabled:opacity-60"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-widest text-[#f2f4f7]/60">
              Client Email
            </label>
            <input
              type="email"
              disabled={isLocked}
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-xl border border-white/15 bg-black/35 px-4 py-2.5 text-sm text-[#f2f4f7] outline-none focus:border-[#d5dae0] disabled:opacity-60"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[10px] uppercase tracking-widest text-[#f2f4f7]/60">
            Project Notes (Visible Live on Freelancer Dashboard)
          </label>
          <textarea
            rows={2}
            disabled={isLocked}
            value={clientNotes}
            onChange={(e) => setClientNotes(e.target.value)}
            placeholder="Share updated goals, reference links, or internal stakeholder feedback..."
            className="w-full resize-none rounded-xl border border-white/15 bg-black/35 p-3 text-sm text-[#f2f4f7] outline-none focus:border-[#d5dae0] disabled:opacity-60"
          />
        </div>
      </section>

      {/* Open Items Requiring Decision */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] uppercase tracking-[0.26em] text-[#9aa4af]">
              Shape Your Website
            </span>
            <h2 className="font-serif text-2xl text-[#f2f4f7]">
              Project Questions ({openGaps.length} to go)
            </h2>
          </div>
          <p className="text-xs text-[#f2f4f7]/60">
            Start with what the website should do. If you are unsure, use our suggestion and the freelancer can refine it with you.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-[10px] uppercase tracking-wider">
          <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-emerald-300">Green: {confirmedGaps.length} confirmed</span>
          <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-amber-300">Yellow: {brief.gaps.filter((gap) => gap.status === "amber").length} needs clarity</span>
          <span className="rounded-full border border-red-400/30 bg-red-500/10 px-3 py-1 text-red-300">Red: {brief.gaps.filter((gap) => gap.status === "red").length} missing</span>
        </div>

        {openGaps.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
            <h3 className="mt-3 font-serif text-xl text-[#f2f4f7]">
              Every Scope Item Confirmed
            </h3>
            <p className="mt-1 text-sm text-[#f2f4f7]/65">
              Zero open gaps remain. You can still edit any confirmed answer below or update your notes above.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 px-4 py-3">
              <span className="text-xs text-white/70">Question {Math.min(activeQuestionIndex + 1, openGaps.length)} of {openGaps.length} - tailored to your idea</span>
              <div className="flex gap-2">
                <button type="button" disabled={activeQuestionIndex === 0} onClick={() => setActiveQuestionIndex((value) => Math.max(0, value - 1))} className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1.5 text-[10px] uppercase text-white/70 disabled:opacity-40"><ArrowLeft className="h-3 w-3" /> Previous</button>
                <button type="button" disabled={activeQuestionIndex >= openGaps.length - 1} onClick={() => setActiveQuestionIndex((value) => Math.min(openGaps.length - 1, value + 1))} className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1.5 text-[10px] uppercase text-white/70 disabled:opacity-40">Skip for now <ArrowRight className="h-3 w-3" /></button>
              </div>
            </div>
            {activeQuestion ? [activeQuestion].map((gap) => {
              const draft = drafts[gap.id] ?? {
                answer: "",
                approveAssumption: false,
              };
              const isAmber = gap.status === "amber";

              return (
                <div
                  key={gap.id}
                  className={`glass-card rounded-2xl p-6 ${
                    draft.approveAssumption || draft.answer.trim()
                      ? "border-[#d5dae0]/60 bg-[#d5dae0]/5"
                      : isAmber
                      ? "border-amber-400/30"
                      : "border-red-400/30"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.25em] text-[#d5dae0]">
                      {gap.category}
                      </span>
                      <h3 className="mt-1 font-serif text-xl text-[#f2f4f7]">
                        {gap.label}
                      </h3>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium uppercase tracking-wider ${
                        isAmber
                          ? "border-amber-400/30 bg-amber-500/15 text-amber-300"
                          : "border-red-400/30 bg-red-500/15 text-red-300"
                      }`}
                    >
                      {isAmber ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      {isAmber ? "Needs Clarification" : "Missing Detail"}
                    </span>
                  </div>

                  {gap.question_text ? (
                    <div className="mt-4 rounded-xl border border-white/10 bg-black/25 p-4">
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-sky-200">{brief.llm_mode === "deepseek" ? "AI question for this brief" : "Demo-mode question"}</span>
                    <p className="mt-2 text-sm leading-relaxed text-[#f2f4f7]/90">
                      {gap.question_text}
                    </p>
                    <p className="mt-2 text-xs text-white/55">{isAmber && gap.quote ? "Why we're asking: you mentioned “" + gap.quote + "”, and we'd like to understand what you mean." : "Why we're asking: we need this detail to agree on what the website should include."}</p>
                    </div>
                  ) : null}

                  {gap.assumption_text ? (
                    <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-[#9aa4af]/30 bg-[#9aa4af]/10 p-4 sm:flex-row sm:items-center">
                      <p className="text-xs leading-relaxed text-[#f2f4f7]/85">
                        <span className="font-semibold text-[#9aa4af]">
                          {brief.llm_mode === "deepseek" ? "AI Suggested Assumption:" : "Demo-mode Assumption:"}{" "}
                        </span>
                        {gap.assumption_text}
                      </p>

                      {!isLocked ? (
                        <button
                          type="button"
                          onClick={() => toggleApprove(gap)}
                          className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[11px] font-semibold uppercase tracking-widest transition-all ${
                            draft.approveAssumption
                              ? "bg-emerald-500 text-[#0b0d10] shadow-lg"
                              : "border border-[#d5dae0]/50 bg-black/40 text-[#d5dae0] hover:bg-[#d5dae0]/20"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {draft.approveAssumption
                            ? "Assumption Approved"
                            : "Use This Suggestion"}
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  {!isLocked ? (
                    <div className="mt-3">
                      <input
                        type="text"
                        value={draft.answer}
                        onChange={(e) => setAnswer(gap, e.target.value)}
                        placeholder="Or tell us what you want in your own words..."
                        className="w-full rounded-xl border border-white/15 bg-black/35 px-4 py-2.5 text-sm text-[#f2f4f7] placeholder-[#f2f4f7]/35 outline-none focus:border-[#d5dae0]"
                      />
                    </div>
                  ) : null}
                </div>
              );
            }) : null}
            {activeQuestion && !isLocked ? (
              <div className="flex justify-end">
                <button type="button" onClick={saveCurrentAnswerAndContinue} disabled={submitting} className="btn-luxury inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[11px] font-semibold uppercase tracking-widest disabled:opacity-50">
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  Save answer and refresh questions
                </button>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* Confirmed Ledger Items (Editable by client if unlocked) */}
      {confirmedGaps.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-[0.26em] text-emerald-400">
              Confirmed Scope • {confirmedGaps.length} Items
            </span>
            {!isLocked ? (
              <span className="text-[11px] text-[#f2f4f7]/45">
                Click Edit to update any confirmed requirement
              </span>
            ) : null}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {confirmedGaps.map((gap) => {
              const isEditing = Boolean(editingConfirmedIds[gap.id]);
              const draft = drafts[gap.id];

              return (
                <div
                  key={gap.id}
                  className="glass-card rounded-xl border-emerald-400/25 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif text-base text-[#f2f4f7]">
                      {gap.label}
                    </span>
                    <div className="flex items-center gap-2">
                      {!isLocked ? (
                        <button
                          type="button"
                          onClick={() => toggleEditConfirmed(gap)}
                          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] uppercase tracking-wider text-[#d5dae0] hover:bg-white/10"
                        >
                          <Pencil className="h-3 w-3" />
                          {isEditing ? "Cancel" : "Edit"}
                        </button>
                      ) : null}
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    </div>
                  </div>

                  {isEditing ? (
                    <input
                      type="text"
                      value={draft?.answer ?? ""}
                      onChange={(e) => setAnswer(gap, e.target.value)}
                      placeholder="Update your confirmed answer..."
                      className="mt-3 w-full rounded-lg border border-[#d5dae0]/50 bg-black/45 px-3 py-2 text-xs text-[#f2f4f7] outline-none focus:border-[#d5dae0]"
                    />
                  ) : (
                    <p className="mt-2 text-xs italic text-emerald-200/80">
                      &ldquo;{gap.client_answer || gap.quote}&rdquo;
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Save / Submit Bar */}
      {!isLocked ? (
        <section className="glass-panel rounded-2xl p-6 space-y-4">
          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#d5dae0]">
              Additional Message to Freelancer
            </span>
            <textarea
              rows={3}
              value={freeformReply}
              onChange={(e) => setFreeformReply(e.target.value)}
              placeholder="Add any extra notes, updated timeline, or budget adjustments..."
              className="mt-2 w-full resize-none rounded-xl border border-white/15 bg-black/35 p-3.5 text-sm text-[#f2f4f7] placeholder-[#f2f4f7]/35 outline-none focus:border-[#d5dae0]"
            />
          </label>

          {error ? <p className="text-xs text-red-300">{error}</p> : null}
          {message ? (
            <p className="text-xs text-emerald-300">{message}</p>
          ) : null}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="btn-luxury inline-flex items-center gap-2 rounded-full px-7 py-3 text-xs font-semibold uppercase tracking-[0.22em] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Syncing to Studio...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Save &amp; Sync Updates
                </>
              )}
            </button>
          </div>
        </section>
      ) : null}
    </form>
  );
}
