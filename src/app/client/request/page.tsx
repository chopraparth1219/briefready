"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Check,
  Loader2,
  Sparkles,
  Users,
  ShieldAlert,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useStoredSession } from "@/lib/auth";
import type { SpecialtySummary } from "@/lib/types";

function ClientSpecialtyRequestContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("specialty") ?? "";
  const session = useStoredSession();

  const [specialties, setSpecialties] = useState<SpecialtySummary[]>([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState(initialParam);
  const [selectedFreelancerId, setSelectedFreelancerId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [clientName, setClientName] = useState(session?.name ?? "");
  const [clientEmail, setClientEmail] = useState(session?.email ?? "");
  const [sourceText, setSourceText] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/specialties")
      .then((res) => res.json())
      .then((data) => {
        const list: SpecialtySummary[] = data.specialties ?? [];
        setSpecialties(list);
        const match =
          list.find(
            (s) => s.specialty.toLowerCase() === initialParam.toLowerCase()
          ) ?? list[0];
        if (match) {
          setSelectedSpecialty(match.specialty);
          setSelectedFreelancerId(match.freelancers[0]?.id ?? "");
        }
      })
      .finally(() => setLoadingList(false));
  }, [initialParam]);

  const activeSpecObj = specialties.find(
    (s) => s.specialty === selectedSpecialty
  );

  const handleSelectSpecialty = (spec: SpecialtySummary) => {
    setSelectedSpecialty(spec.specialty);
    setSelectedFreelancerId(spec.freelancers[0]?.id ?? "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSpecialty) {
      setError("Please select one of the available freelancer specialties.");
      return;
    }
    if (sourceText.trim().length < 10) {
      setError("Describe your project requirements (at least 10 characters).");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText,
          specialty: selectedSpecialty,
          freelancerId: selectedFreelancerId || undefined,
          title: title.trim() || undefined,
          clientName: (clientName || session?.name || "").trim() || undefined,
          clientEmail:
            (clientEmail || session?.email || "").trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not submit brief request.");
      }

      router.push(`/client/brief/${data.brief.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-10">
      <div className="animate-fade-in text-center">
        <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.28em] text-[#e69c5d]">
          <Sparkles className="h-3.5 w-3.5" />
          Available Studio Specialties
        </span>
        <h1 className="mt-2 font-serif text-4xl font-medium text-[#f8f5f2] sm:text-5xl">
          Choose the Freelancing Specialty You Need
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-[#f8f5f2]/65">
          Every specialty below is actively registered by freelancers on the platform. Select a specialty, share your initial brief, and review the generated Assumption Ledger—your freelancer&apos;s dashboard updates instantaneously.
        </p>
      </div>

      {loadingList ? (
        <div className="flex justify-center py-12 text-sm text-[#f8f5f2]/60">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#d4af37]" />
          Loading registered freelancer specialties...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {specialties.map((spec, idx) => {
              const isSelected = spec.specialty === selectedSpecialty;
              return (
                <button
                  key={spec.specialty}
                  type="button"
                  onClick={() => handleSelectSpecialty(spec)}
                  style={{ animationDelay: `${idx * 70}ms` }}
                  className={`glass-card animate-fade-in rounded-2xl p-6 text-left ${
                    isSelected
                      ? "border-[#d4af37] bg-[#d4af37]/12 shadow-[0_0_28px_rgba(212,175,55,0.2)]"
                      : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em] text-[#e69c5d]">
                      <Users className="h-3.5 w-3.5" />
                      {spec.freelancerCount} Available
                    </span>
                    {isSelected ? (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#d4af37] text-[#1a1512]">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    ) : null}
                  </div>
                  <h2 className="mt-3 font-serif text-xl text-[#f8f5f2]">
                    {spec.specialty}
                  </h2>
                  <p className="mt-2 text-xs text-[#f8f5f2]/60">
                    Specialists:{" "}
                    {spec.freelancers.map((f) => f.name).join(", ")}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="glass-panel animate-fade-in-delay-1 rounded-3xl p-7 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-[0.26em] text-[#d4af37]">
                  Selected Specialty
                </span>
                <h3 className="mt-1 font-serif text-2xl text-[#f8f5f2]">
                  {selectedSpecialty || "Select a specialty above"}
                </h3>
              </div>

              {activeSpecObj && activeSpecObj.freelancers.length > 1 ? (
                <select
                  value={selectedFreelancerId}
                  onChange={(e) => setSelectedFreelancerId(e.target.value)}
                  className="rounded-full border border-white/15 bg-black/40 px-4 py-2 text-xs text-[#f8f5f2] outline-none focus:border-[#d4af37]"
                >
                  {activeSpecObj.freelancers.map((f) => (
                    <option key={f.id} value={f.id}>
                      Assign to {f.name}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Project Title"
                className="rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-sm text-[#f8f5f2] placeholder-[#f8f5f2]/40 outline-none focus:border-[#d4af37]"
              />
              <input
                type="text"
                value={clientName || session?.name || ""}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Your Name"
                className="rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-sm text-[#f8f5f2] placeholder-[#f8f5f2]/40 outline-none focus:border-[#d4af37]"
              />
              <input
                type="email"
                value={clientEmail || session?.email || ""}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="Your Email"
                className="rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-sm text-[#f8f5f2] placeholder-[#f8f5f2]/40 outline-none focus:border-[#d4af37]"
              />
            </div>

            <textarea
              rows={5}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Describe what you need—goals, deliverables, timeline, budget, or anything you already know..."
              className="w-full resize-none rounded-xl border border-white/15 bg-black/40 p-4 text-sm leading-relaxed text-[#f8f5f2] placeholder-[#f8f5f2]/40 outline-none focus:border-[#d4af37]"
            />

            {error ? (
              <div className="flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
                <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="btn-luxury inline-flex items-center gap-2.5 rounded-full px-8 py-3.5 text-xs font-semibold uppercase tracking-[0.22em] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating Brief...
                  </>
                ) : (
                  <>
                    Submit to Specialist &amp; Open Ledger
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

export default function ClientRequestPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#1a1512] text-[#f8f5f2]">
      <Navbar />
      <main className="flex-1 px-6 py-14">
        <Suspense
          fallback={
            <div className="py-20 text-center text-sm text-[#f8f5f2]/60">
              Loading client request portal...
            </div>
          }
        >
          <ClientSpecialtyRequestContent />
        </Suspense>
      </main>
    </div>
  );
}
