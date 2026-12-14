"use client";

import React, { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Check, CircleAlert, Loader2, MessageCircle, Send, Sparkles } from "lucide-react";
import { useStoredSession } from "@/lib/auth";
import type { BriefMessage, BriefRecord, BriefStatus, ScopeChangeRequest } from "@/lib/types";

const STATUS_LABELS: Record<BriefStatus, string> = {
  draft: "Draft",
  pending_client: "Pending review",
  needs_info: "Needs information",
  accepted: "Accepted",
  declined: "Declined",
  in_progress: "In progress",
  completed: "Completed",
  locked: "Brief locked",
};
const NEXT_ACTIONS: Partial<Record<BriefStatus, Array<{ status: BriefStatus; label: string }>>> = {
  pending_client: [
    { status: "accepted", label: "Accept request" },
    { status: "needs_info", label: "Request information" },
    { status: "declined", label: "Decline" },
  ],
  needs_info: [
    { status: "accepted", label: "Accept request" },
    { status: "declined", label: "Decline" },
  ],
  accepted: [
    { status: "in_progress", label: "Start work" },
    { status: "needs_info", label: "Request information" },
  ],
  in_progress: [
    { status: "completed", label: "Mark complete" },
    { status: "needs_info", label: "Request information" },
  ],
};

function statusTone(status: ScopeChangeRequest["classification"]) {
  if (status === "in_scope") return "border-emerald-400/30 bg-emerald-500/10 text-emerald-300";
  if (status === "new_scope") return "border-red-400/30 bg-red-500/10 text-red-300";
  return "border-amber-400/30 bg-amber-500/10 text-amber-200";
}

export function RequestCollaboration({
  brief,
  onBriefUpdated,
  readOnly = false,
}: {
  brief: BriefRecord;
  onBriefUpdated: (brief: BriefRecord) => void;
  readOnly?: boolean;
}) {
  const session = useStoredSession();
  const [messages, setMessages] = useState<BriefMessage[]>([]);
  const [changes, setChanges] = useState<ScopeChangeRequest[]>([]);
  const [messageText, setMessageText] = useState("");
  const [proposal, setProposal] = useState("");
  const [sending, setSending] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pendingMessageId = useRef("");
  const pendingSubmissionId = useRef("");
  const messageListRef = useRef<HTMLDivElement>(null);
  const suggestedQuestions = session?.role === "client"
    ? [
        "Can you share an example of a similar project you have completed?",
        "What approach would you recommend for the first version?",
        "What timeline and milestones do you suggest?",
        "What materials or access will you need from me to begin?",
      ]
    : [
        "Who is the main audience, and what should they be able to do first?",
        "Which pages or features are essential for the first launch?",
        "Do you already have copy, images, branding, or other content ready?",
        "Are there existing services or accounts this project must connect to?",
      ];

  const loadMessages = useCallback(async () => {
    const response = await fetch("/api/briefs/" + brief.id + "/messages", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load this conversation.");
    setMessages(data.messages ?? []);
  }, [brief.id]);

  const loadChanges = useCallback(async () => {
    const response = await fetch("/api/briefs/" + brief.id + "/scope-changes", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load scope proposals.");
    setChanges(data.changes ?? []);
  }, [brief.id]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const [briefResponse, messageResponse, changeResponse] = await Promise.all([
          fetch("/api/briefs/" + brief.id, { cache: "no-store" }),
          fetch("/api/briefs/" + brief.id + "/messages", { cache: "no-store" }),
          brief.status === "locked"
            ? fetch("/api/briefs/" + brief.id + "/scope-changes", { cache: "no-store" })
            : Promise.resolve(null),
        ]);
        const briefData = await briefResponse.json();
        if (!briefResponse.ok) throw new Error(briefData.error || "Could not refresh this request.");
        const messageData = await messageResponse.json();
        if (!messageResponse.ok) throw new Error(messageData.error || "Could not load this conversation.");
        let changeData: { changes?: ScopeChangeRequest[] } | null = null;
        if (changeResponse) {
          changeData = await changeResponse.json();
          if (!changeResponse.ok) throw new Error("Could not load scope proposals.");
        }
        if (active) {
          onBriefUpdated(briefData.brief);
          setMessages(messageData.messages ?? []);
          if (changeData) setChanges(changeData.changes ?? []);
          setError(null);
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not refresh this request.");
      }
    };
    void refresh();
    const interval = window.setInterval(() => { void refresh(); }, 5000);
    return () => { active = false; window.clearInterval(interval); };
  }, [brief.id, brief.status, onBriefUpdated]);

  useEffect(() => {
    messageListRef.current?.scrollTo({ top: messageListRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    if (!messageText.trim() || sending) return;
    setSending(true);
    setError(null);
    const idempotencyKey = pendingMessageId.current || crypto.randomUUID();
    pendingMessageId.current = idempotencyKey;
    try {
      const response = await fetch("/api/briefs/" + brief.id + "/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: messageText.trim(), clientMessageId: idempotencyKey }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not send message.");
      pendingMessageId.current = "";
      setMessageText("");
      await loadMessages();
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Could not send message. You can retry safely.");
    } finally {
      setSending(false);
    }
  };

  const updateStatus = async (status: BriefStatus) => {
    if (changingStatus) return;
    setChangingStatus(true);
    setError(null);
    try {
      const response = await fetch("/api/briefs/" + brief.id + "/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update request status.");
      onBriefUpdated(data.brief);
      setNotice("Request status saved.");
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "Could not update request status.");
    } finally {
      setChangingStatus(false);
    }
  };

  const createScopeProposal = async (event: FormEvent) => {
    event.preventDefault();
    if (!proposal.trim() || comparing) return;
    setComparing(true);
    setError(null);
    const submissionId = pendingSubmissionId.current || crypto.randomUUID();
    pendingSubmissionId.current = submissionId;
    try {
      const response = await fetch("/api/briefs/" + brief.id + "/scope-changes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposal: proposal.trim(), submissionId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not compare the proposed change.");
      pendingSubmissionId.current = "";
      setProposal("");
      setNotice("Scope comparison saved for both participants.");
      await loadChanges();
    } catch (scopeError) {
      setError(scopeError instanceof Error ? scopeError.message : "Scope comparison failed. Your brief is unchanged.");
    } finally {
      setComparing(false);
    }
  };

  const reviewScopeProposal = async (changeId: string, status: "accepted" | "declined") => {
    if (reviewingId) return;
    setReviewingId(changeId);
    setError(null);
    try {
      const response = await fetch("/api/briefs/" + brief.id + "/scope-changes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: changeId, status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save the review.");
      await loadChanges();
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Could not save the review.");
    } finally {
      setReviewingId(null);
    }
  };

  const actions = !readOnly && session?.role === "freelancer" ? NEXT_ACTIONS[brief.status] ?? [] : [];

  return (
    <div className="space-y-6">
      <section className="glass-panel rounded-2xl p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase tracking-[0.24em] text-sky-200">Request status</span>
            <h2 className="mt-1 font-serif text-2xl text-white">{STATUS_LABELS[brief.status]}</h2>
            <p className="mt-1 text-xs text-white/55">Status changes are recorded in the request history.</p>
          </div>
          {actions.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {actions.map((action) => (
                <button key={action.status} type="button" onClick={() => updateStatus(action.status)} disabled={changingStatus} className="rounded-full border border-white/20 bg-white/5 px-4 py-2 text-[10px] font-medium uppercase tracking-wider text-white/85 transition hover:border-sky-200/60 hover:bg-white/10 disabled:opacity-50">
                  {changingStatus ? <Loader2 className="mr-1 inline h-3 w-3 animate-spin" /> : null}{action.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <section id="project-chat" className="glass-panel overflow-hidden rounded-2xl">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/25 bg-sky-200/10 text-sky-100"><MessageCircle className="h-5 w-5" /></div>
          <div><h2 className="font-serif text-xl text-white">Project chat</h2><p className="text-xs text-white/55">Private to this client and assigned freelancer. Messages are saved with the request.</p></div>
        </div>
        <div ref={messageListRef} className="max-h-[360px] min-h-[180px] space-y-3 overflow-y-auto px-5 py-4 sm:px-6" aria-live="polite">
          {messages.length === 0 ? (
            <div className="flex h-[150px] flex-col items-center justify-center text-center text-white/50"><MessageCircle className="mb-2 h-6 w-6 text-sky-100/70" /><p className="text-sm">No messages yet</p><p className="mt-1 text-xs">Start the conversation about this request.</p></div>
          ) : messages.map((message) => {
            const mine = message.sender_id === session?.id;
            return <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}><div className={`max-w-[88%] rounded-2xl border px-4 py-3 sm:max-w-[75%] ${mine ? "border-sky-200/20 bg-sky-100/10" : "border-white/10 bg-black/20"}`}><div className="flex items-center gap-2 text-[10px] text-white/50"><span className="font-semibold text-white/75">{message.sender_name}</span><span>{message.sender_role === "client" ? "Client" : "Freelancer"}</span><time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString()}</time></div><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-white/90">{message.body}</p></div></div>;
          })}
        </div>
        {!readOnly ? <div className="border-t border-white/10 px-4 pt-4 sm:px-6"><p className="mb-2 text-[10px] uppercase tracking-[0.18em] text-white/45">{session?.role === "client" ? "Questions to ask your freelancer" : "Helpful questions for your client"}</p><div className="flex flex-wrap gap-2">{suggestedQuestions.map((question) => <button key={question} type="button" onClick={() => setMessageText(question)} className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-left text-[11px] text-white/65 transition hover:border-sky-100/35 hover:text-white">{question}</button>)}</div></div> : null}
        {readOnly ? <p className="border-t border-white/10 px-5 py-4 text-xs text-white/45 sm:px-6">Read-only view: project messages cannot be sent here.</p> : <form onSubmit={sendMessage} className="flex flex-col gap-2 border-t border-white/10 p-4 sm:flex-row sm:items-end sm:px-6">
          <label className="sr-only" htmlFor="project-chat-message">Write a project message</label>
          <textarea id="project-chat-message" rows={2} maxLength={4000} value={messageText} onChange={(event) => setMessageText(event.target.value)} placeholder="Write a message to the other participant..." className="min-h-[54px] flex-1 resize-y rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-sky-100/50" />
          <button type="submit" disabled={sending || !messageText.trim()} className="btn-luxury inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[10px] font-semibold uppercase tracking-wider disabled:opacity-50">{sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Send</button>
        </form>}
      </section>

      {brief.status === "locked" ? (
        <section className="glass-panel space-y-4 rounded-2xl p-5 sm:p-7">
          <div className="flex items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200/25 bg-amber-200/10 text-amber-100"><Sparkles className="h-5 w-5" /></div><div><h2 className="font-serif text-xl text-white">Check a scope change</h2><p className="mt-1 text-xs leading-relaxed text-white/55">Compare a new request with the locked brief. AI suggests a match; the freelancer makes the final decision.</p></div></div>
          {!readOnly ? <form onSubmit={createScopeProposal} className="space-y-3">
            <label className="block text-xs text-white/70" htmlFor="scope-change-proposal">What new or changed work is being requested?</label>
            <textarea id="scope-change-proposal" rows={3} maxLength={3000} minLength={10} required value={proposal} onChange={(event) => setProposal(event.target.value)} placeholder="Describe the requested change in plain language..." className="w-full resize-y rounded-xl border border-white/15 bg-black/30 p-4 text-sm text-white outline-none placeholder:text-white/35 focus:border-amber-100/50" />
            <div className="flex justify-end"><button disabled={comparing || proposal.trim().length < 10} className="btn-luxury inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wider disabled:opacity-50">{comparing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{comparing ? "Comparing with locked brief..." : "Compare change"}</button></div>
          </form> : <p className="text-xs text-white/45">Read-only view: scope change proposals cannot be submitted here.</p>}
          {changes.length === 0 ? <p className="rounded-xl border border-white/10 bg-black/15 p-4 text-xs text-white/50">No scope changes have been proposed.</p> : <div className="space-y-3">{changes.map((change) => <article key={change.id} className="rounded-xl border border-white/10 bg-black/20 p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-wider ${statusTone(change.classification)}`}>{change.classification.replaceAll("_", " ")}</span><span className="rounded-full border border-white/15 px-3 py-1 text-[10px] uppercase text-white/60">{change.review_status.replaceAll("_", " ")}</span></div><span className="text-[10px] text-white/45">{change.proposer_name} · {new Date(change.created_at).toLocaleString()}</span></div><p className="mt-3 whitespace-pre-wrap text-sm text-white/90">{change.proposal_text}</p><p className="mt-2 text-xs leading-relaxed text-white/65">{change.rationale}</p>{change.matched_scope_excerpt ? <blockquote className="mt-3 border-l-2 border-emerald-300/60 pl-3 text-xs italic text-emerald-100/80">“{change.matched_scope_excerpt}”</blockquote> : null}{change.impact_questions?.length ? <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-amber-100/75">{change.impact_questions.map((question, index) => <li key={index}>{question}</li>)}</ul> : null}{change.review_note ? <p className="mt-3 rounded-lg bg-white/5 p-3 text-xs text-white/70">Freelancer note: {change.review_note}</p> : null}{!readOnly && session?.role === "freelancer" && change.review_status === "pending" ? <div className="mt-4 flex flex-wrap justify-end gap-2"><button type="button" onClick={() => reviewScopeProposal(change.id, "declined")} disabled={reviewingId === change.id} className="rounded-full border border-red-300/25 px-4 py-2 text-[10px] uppercase text-red-200 disabled:opacity-50">Decline proposal</button><button type="button" onClick={() => reviewScopeProposal(change.id, "accepted")} disabled={reviewingId === change.id} className="rounded-full border border-emerald-300/25 bg-emerald-300/10 px-4 py-2 text-[10px] uppercase text-emerald-100 disabled:opacity-50">Accept proposal</button></div> : null}</article>)}</div>}
        </section>
      ) : null}

      {error ? <p role="alert" className="flex items-center gap-2 rounded-xl border border-red-300/25 bg-red-500/10 p-3 text-xs text-red-100"><CircleAlert className="h-4 w-4 shrink-0" />{error}</p> : null}
      {notice ? <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-300/25 bg-emerald-500/10 p-3 text-xs text-emerald-100"><Check className="h-4 w-4 shrink-0" />{notice}</p> : null}
    </div>
  );
}
