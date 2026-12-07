"use client";

import React from "react";
import { ShieldAlert, Sparkles } from "lucide-react";
import type { VerifiedQuoteItem } from "@/lib/types";

interface TextSegment {
  text: string;
  status: "plain" | "confirmed" | "amber";
  topic?: string;
}

function buildNonOverlappingSegments(
  sourceText: string,
  quotes: VerifiedQuoteItem[]
): TextSegment[] {
  const positioned = quotes
    .filter(
      (q): q is VerifiedQuoteItem & { startIndex: number; endIndex: number } =>
        q.startIndex !== null &&
        q.endIndex !== null &&
        q.startIndex >= 0 &&
        q.endIndex <= sourceText.length &&
        q.endIndex > q.startIndex
    )
    .sort((a, b) => {
      if (a.startIndex !== b.startIndex) return a.startIndex - b.startIndex;
      // Prefer confirmed over amber if identical start, and longer span first
      if (a.status !== b.status) return a.status === "confirmed" ? -1 : 1;
      return b.endIndex - a.endIndex;
    });

  // Merge overlapping spans cleanly
  const resolved: Array<{
    start: number;
    end: number;
    status: "confirmed" | "amber";
    topic: string;
  }> = [];

  for (const item of positioned) {
    const last = resolved[resolved.length - 1];
    if (!last || item.startIndex >= last.end) {
      resolved.push({
        start: item.startIndex,
        end: item.endIndex,
        status: item.status,
        topic: item.topic,
      });
    } else if (item.endIndex > last.end) {
      // Partial overlap: extend or split cleanly without duplicating characters
      if (item.status === last.status) {
        last.end = item.endIndex;
        last.topic = `${last.topic}, ${item.topic}`;
      } else {
        resolved.push({
          start: last.end,
          end: item.endIndex,
          status: item.status,
          topic: item.topic,
        });
      }
    }
  }

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const span of resolved) {
    if (span.start > cursor) {
      segments.push({
        text: sourceText.slice(cursor, span.start),
        status: "plain",
      });
    }
    segments.push({
      text: sourceText.slice(span.start, span.end),
      status: span.status,
      topic: span.topic,
    });
    cursor = span.end;
  }

  if (cursor < sourceText.length) {
    segments.push({
      text: sourceText.slice(cursor),
      status: "plain",
    });
  }

  return segments;
}

export function SourceHighlighter({
  sourceText,
  verifiedQuotes,
}: {
  sourceText: string;
  verifiedQuotes: VerifiedQuoteItem[];
}) {
  const segments = buildNonOverlappingSegments(sourceText, verifiedQuotes);
  const demotedQuotes = verifiedQuotes.filter((q) => !q.verified);

  return (
    <div className="glass-panel rounded-2xl p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[10px] uppercase tracking-[0.26em] text-[#d4af37]">
            Verbatim Source Audit
          </span>
          <h3 className="mt-0.5 font-serif text-lg text-[#f8f5f2]">
            Client Message Transcript
          </h3>
        </div>

        <div className="flex items-center gap-4 text-[11px] uppercase tracking-wider">
          <span className="flex items-center gap-1.5 text-[#d4af37]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#d4af37]" />
            Verified Confirmed
          </span>
          <span className="flex items-center gap-1.5 text-amber-300">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            Vague / Amber
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#120e0c]/85 p-5 font-sans text-sm leading-7 whitespace-pre-wrap text-[#f8f5f2]/85">
        {segments.map((seg, i) => {
          if (seg.status === "confirmed") {
            return (
              <mark
                key={i}
                title={`Verified Confirmed (${seg.topic})`}
                className="rounded bg-[#d4af37]/20 px-1 py-0.5 text-[#f8f5f2] border-b border-[#d4af37] transition-colors hover:bg-[#d4af37]/30"
              >
                {seg.text}
              </mark>
            );
          }

          if (seg.status === "amber") {
            return (
              <mark
                key={i}
                title={`Flagged Amber / Vague (${seg.topic})`}
                className="rounded bg-amber-500/20 px-1 py-0.5 text-amber-100 border-b border-amber-400 transition-colors hover:bg-amber-500/30"
              >
                {seg.text}
              </mark>
            );
          }

          return <span key={i}>{seg.text}</span>;
        })}
      </div>

      {demotedQuotes.length > 0 ? (
        <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-amber-300">
            <ShieldAlert className="h-4 w-4" />
            <span>
              Anti-Hallucination Shield: {demotedQuotes.length} Unverified Quote
              {demotedQuotes.length > 1 ? "s" : ""} Auto-Demoted to Amber
            </span>
          </div>
          <ul className="mt-2 space-y-1 text-xs text-amber-100/80">
            {demotedQuotes.map((dq) => (
              <li key={dq.id} className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                <span>
                  &ldquo;{dq.quote}&rdquo; ({dq.topic}) — {dq.demotionReason}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
