"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, ShieldAlert, Sparkles } from "lucide-react";
import { useStoredSession } from "@/lib/auth";
import type { SpecialtySummary } from "@/lib/types";

export function GlassPasteBox({
  initialSpecialty,
  compact = false,
}: {
  initialSpecialty?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const session = useStoredSession();

  const [availableSpecialties, setAvailableSpecialties] = useState<
    SpecialtySummary[]
  >([]);
  const [customSpecialty, setCustomSpecialty] = useState<string>(
    initialSpecialty ?? ""
  );
  const [title, setTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/specialties")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.specialties)) {
          setAvailableSpecialties(data.specialties);
        }
      })
      .catch(() => {});
  }, []);

  const effectiveSpecialty =
    customSpecialty.trim() ||
    initialSpecialty?.trim() ||
    (session?.role === "freelancer" ? session.specialty ?? "" : "") ||
    availableSpecialties[0]?.specialty ||
    "Custom Studio Consulting";

  const handleSample = () => {
    setTitle("Aurelia Atelier — Scope Intake");
    setClientName("Elena Vance");
    setSourceText(
      "Hi! We are launching next month and need deliverables in Figma with our existing primary logo wordmark. Looking for an editorial luxury aesthetic — let us know pricing and timeline!"
    );
    setError(null);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sourceText.trim().length < 10) {
      setError(
        "Paste at least a short client message (10+ characters) to analyze."
      );
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText,
          specialty: effectiveSpecialty,
          title: title.trim() || undefined,
          clientName: clientName.trim() || undefined,
          freelancerId:
            session?.role === "freelancer" ? session.id : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Analysis failed");
      }

      router.push(
        session?.role === "client"
          ? `/client/brief/${data.brief.id}`
          : `/brief/${data.brief.id}`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not analyze client request."
      );
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleAnalyze}
      className={`glass-panel rounded-2xl ${
        compact ? "p-5 sm:p-6" : "p-6 sm:p-8"
      } text-left transition-all duration-500`}
    >
      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.25em] text-[#d4af37]">
            <Sparkles className="h-3.5 w-3.5" />
            Zero-Hallucination Intake Engine
          </span>
          <h2 className="mt-1 font-serif text-xl font-medium text-[#f8f5f2]">
            Paste Raw Client Message
          </h2>
        </div>

        <div className="text-right">
          <span className="text-[10px] uppercase tracking-[0.22em] text-[#e69c5d]">
            Active Specialty
          </span>
          <div className="text-xs font-medium text-[#f8f5f2]/90">
            {effectiveSpecialty}
          </div>
        </div>
      </div>

      {/* Specialty Input / Dynamic Freelancer Specialties Picker */}
      <div className="mb-3 space-y-2">
        <input
          type="text"
          value={customSpecialty}
          onChange={(e) => setCustomSpecialty(e.target.value)}
          placeholder={`Specialty (e.g. ${
            session?.specialty || "3D Motion Design, Shopify CRO, Brand Strategy"
          })`}
          className="w-full rounded-xl border border-[#d4af37]/30 bg-black/40 px-4 py-2.5 text-sm text-[#f8f5f2] placeholder-[#f8f5f2]/40 outline-none transition-colors focus:border-[#d4af37]"
        />

        {availableSpecialties.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-widest text-[#f8f5f2]/45">
              Registered Freelancers:
            </span>
            {availableSpecialties.map((spec) => (
              <button
                key={spec.specialty}
                type="button"
                onClick={() => setCustomSpecialty(spec.specialty)}
                className={`rounded-full border px-3 py-1 text-[10px] tracking-wider transition-all duration-300 ${
                  effectiveSpecialty.toLowerCase() ===
                  spec.specialty.toLowerCase()
                    ? "border-[#d4af37] bg-[#d4af37]/20 text-[#d4af37]"
                    : "border-white/15 bg-white/5 text-[#f8f5f2]/70 hover:border-[#d4af37]/40 hover:text-[#f8f5f2]"
                }`}
              >
                {spec.specialty}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mb-3 grid gap-3 sm:grid-cols-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Optional project title"
          className="w-full rounded-xl border border-white/15 bg-black/35 px-4 py-2.5 text-sm text-[#f8f5f2] placeholder-[#f8f5f2]/40 outline-none transition-colors focus:border-[#d4af37]/70"
        />
        <input
          type="text"
          value={clientName}
          onChange={(e) => setClientName(e.target.value)}
          placeholder="Client name (optional)"
          className="w-full rounded-xl border border-white/15 bg-black/35 px-4 py-2.5 text-sm text-[#f8f5f2] placeholder-[#f8f5f2]/40 outline-none transition-colors focus:border-[#d4af37]/70"
        />
      </div>

      <div className="relative">
        <textarea
          rows={compact ? 4 : 5}
          value={sourceText}
          onChange={(e) => setSourceText(e.target.value)}
          placeholder="Paste a messy Slack DM, WhatsApp transcript, or vague client email here..."
          className="w-full resize-none rounded-xl border border-white/15 bg-black/40 p-4 text-sm leading-relaxed text-[#f8f5f2] placeholder-[#f8f5f2]/40 outline-none transition-colors focus:border-[#d4af37]/70"
        />
      </div>

      {error ? (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="mt-4 flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={handleSample}
          className="self-start rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-[11px] tracking-wider text-[#e69c5d] transition-colors hover:border-[#d4af37]/50 hover:bg-white/10"
        >
          Load Sample Client Message
        </button>

        <button
          type="submit"
          disabled={loading}
          className="btn-luxury inline-flex items-center justify-center gap-2.5 rounded-full px-7 py-3 text-xs font-semibold uppercase tracking-[0.22em] disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Verifying Quotes...
            </>
          ) : (
            <>
              Audit &amp; Build Brief
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
