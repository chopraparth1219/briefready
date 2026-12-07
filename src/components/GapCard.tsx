"use client";

import React from "react";
import { CheckCircle2, AlertTriangle, XCircle, Clock, Quote } from "lucide-react";
import type { GapItem } from "@/lib/types";

export function GapCard({ gap }: { gap: GapItem }) {
  const config =
    gap.status === "confirmed"
      ? {
          badge: "Confirmed",
          icon: CheckCircle2,
          borderClass: "border-emerald-400/25 hover:border-emerald-400/50",
          pillClass: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
          accentText: "text-emerald-300",
        }
      : gap.status === "amber"
      ? {
          badge: "Amber • Vague",
          icon: AlertTriangle,
          borderClass: "border-amber-400/30 hover:border-amber-400/60",
          pillClass: "bg-amber-500/15 text-amber-300 border-amber-400/30",
          accentText: "text-amber-300",
        }
      : {
          badge: "Red • Not Said",
          icon: XCircle,
          borderClass: "border-red-400/30 hover:border-red-400/60",
          pillClass: "bg-red-500/15 text-red-300 border-red-400/30",
          accentText: "text-red-300",
        };

  const Icon = config.icon;

  return (
    <div className={`glass-card rounded-2xl p-5 ${config.borderClass}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-[10px] uppercase tracking-[0.25em] text-[#d4af37]/80">
            {gap.category}
          </span>
          <h4 className="mt-1 font-serif text-lg font-medium text-[#f8f5f2]">
            {gap.label}
          </h4>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/30 px-2.5 py-1 text-[11px] font-medium text-[#e69c5d]">
            <Clock className="h-3 w-3" />
            {gap.guess_cost_hours}h risk
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium uppercase tracking-wider ${config.pillClass}`}
          >
            <Icon className="h-3.5 w-3.5" />
            {config.badge}
          </span>
        </div>
      </div>

      {gap.quote ? (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-white/10 bg-black/30 p-3.5 text-sm text-[#f8f5f2]/85">
          <Quote className={`mt-0.5 h-4 w-4 shrink-0 ${config.accentText}`} />
          <div>
            <p className="italic">&ldquo;{gap.quote}&rdquo;</p>
            {gap.approved_assumption ? (
              <span className="mt-1 inline-block text-[10px] uppercase tracking-widest text-emerald-400">
                Approved via Client Assumption Ledger
              </span>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="mt-3 text-xs italic text-[#f8f5f2]/50">
          No verbatim confirmation detected in client message.
        </div>
      )}

      {gap.status !== "confirmed" ? (
        <div className="mt-4 space-y-2.5 border-t border-white/10 pt-3.5">
          {gap.question_text ? (
            <p className="text-sm text-[#f8f5f2]/90">
              <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#d4af37]">
                Client Ask:
              </span>
              {gap.question_text}
            </p>
          ) : null}
          {gap.assumption_text ? (
            <p className="rounded-lg border border-[#e69c5d]/25 bg-[#e69c5d]/10 px-3.5 py-2.5 text-xs leading-relaxed text-[#e69c5d]">
              {gap.assumption_text}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
