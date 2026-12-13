"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Loader2,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { authenticateUser } from "@/lib/auth";
import type { SpecialtySummary } from "@/lib/types";

function ClientLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirect");

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [specialties, setSpecialties] = useState<SpecialtySummary[]>([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>("");
  const [briefId, setBriefId] = useState(
    redirectParam?.replace("/client/brief/", "") || ""
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/specialties")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.specialties) && data.specialties.length > 0) {
          setSpecialties(data.specialties);
          setSelectedSpecialty(data.specialties[0].specialty);
        }
      })
      .catch(() => {});
  }, []);

  const handleModeSwitch = (nextMode: "signin" | "signup") => {
    setMode(nextMode);
    setError(null);
    setVerificationMessage(null);
    if (nextMode === "signup") setPassword("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const result = await authenticateUser({
        email,
        password,
        name: mode === "signup" ? name : undefined,
        role: "client",
        mode,
      });

      if (result.verificationRequired) {
        setMode("signin");
        setVerificationMessage(`We sent a verification link to ${result.email}. Open it before signing in.`);
        setLoading(false);
        return;
      }

      if (redirectParam?.startsWith("/")) {
        router.push(redirectParam);
        return;
      }

      if (briefId.trim()) {
        router.push(`/client/brief/${briefId.trim()}`);
        return;
      }

      router.push("/client/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
      setLoading(false);
    }
  };

  const resendVerification = async () => {
    setResending(true);
    setError(null);
    setVerificationMessage(null);
    try {
      const response = await fetch("/api/auth/verification/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role: "client" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not send the email. Try again shortly.");
      setVerificationMessage(data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the email. Try again shortly.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="glass-panel animate-fade-in relative z-10 w-full max-w-lg rounded-3xl p-8 sm:p-10">
      <div className="mb-8 text-center">
        <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.28em] text-[#9aa4af]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Client Review &amp; Hiring Portal
        </span>
        <h1 className="mt-2 font-serif text-3xl font-medium text-[#f2f4f7]">
          {mode === "signup" ? "Create Client Account" : "Client Sign In"}
        </h1>
        <p className="mt-2 text-sm text-[#f2f4f7]/65">
          Choose the freelancer specialty you need or open an active brief to approve assumptions.
        </p>
      </div>

      <div className="mb-6 flex rounded-full border border-white/15 bg-black/35 p-1">
        {(["signin", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => handleModeSwitch(m)}
            className={`flex-1 rounded-full py-2 text-xs font-medium uppercase tracking-widest transition-all duration-300 ${
              mode === m
                ? "bg-gradient-to-r from-[#d5dae0] to-[#9aa4af] text-[#08090c]"
                : "text-[#f2f4f7]/65 hover:text-[#f2f4f7]"
            }`}
          >
            {m === "signin" ? "Client Sign In" : "New Account"}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "signup" ? (
          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-[0.22em] text-[#f2f4f7]/70">
              Your Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sophia Laurent"
              className="w-full rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-sm text-[#f2f4f7] placeholder-[#f2f4f7]/35 outline-none focus:border-[#d5dae0]"
            />
          </div>
        ) : null}

        <div>
          <label className="mb-1.5 block text-[11px] uppercase tracking-[0.22em] text-[#f2f4f7]/70">
            Email Address
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="w-full rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-sm text-[#f2f4f7] placeholder-[#f2f4f7]/35 outline-none focus:border-[#d5dae0]"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] uppercase tracking-[0.22em] text-[#f2f4f7]/70">
            Password
          </label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-white/15 bg-black/35 px-4 py-3 pr-11 text-sm text-[#f2f4f7] placeholder-[#f2f4f7]/35 outline-none focus:border-[#d5dae0]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#f2f4f7]/50 hover:text-[#d5dae0]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {!redirectParam ? (
          <>
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-[#d5dae0]">
                <Sparkles className="h-3.5 w-3.5" />
                Choose Freelancing Specialty Needed
              </label>
              <select
                value={selectedSpecialty}
                onChange={(e) => setSelectedSpecialty(e.target.value)}
                className="w-full rounded-xl border border-[#d5dae0]/35 bg-[#0b0d10] px-4 py-3 text-sm text-[#f2f4f7] outline-none focus:border-[#d5dae0]"
              >
                {specialties.length === 0 ? (
                  <option value="">Loading available specialties...</option>
                ) : (
                  specialties.map((spec) => (
                    <option key={spec.specialty} value={spec.specialty}>
                      {spec.specialty} ({spec.freelancerCount} specialist
                      {spec.freelancerCount === 1 ? "" : "s"})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] uppercase tracking-[0.22em] text-[#f2f4f7]/60">
                Or Enter Existing Brief ID (Optional)
              </label>
              <input
                type="text"
                value={briefId}
                onChange={(e) => setBriefId(e.target.value)}
                placeholder="Leave blank to start a new brief, or e.g. demo-design-01"
                className="w-full rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-sm text-[#f2f4f7] placeholder-[#f2f4f7]/35 outline-none focus:border-[#d5dae0]"
              />
            </div>
          </>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="animate-fade-in flex items-center gap-2.5 rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-xs text-red-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={loading}
          className="btn-luxury flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-xs font-semibold uppercase tracking-[0.24em] disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Verifying Credentials...
            </>
          ) : (
            <>
              {mode === "signup"
                ? "Create Client Account"
                : redirectParam || briefId.trim()
                ? "Sign In & Open Brief"
                : "Sign In"}
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      {verificationMessage ? <p role="status" className="mt-4 rounded-xl border border-emerald-300/25 bg-emerald-300/10 p-3 text-xs leading-relaxed text-emerald-100">{verificationMessage}</p> : null}
      <button type="button" onClick={resendVerification} disabled={resending || !email.trim()} className="mt-4 w-full text-center text-xs text-[#9aa4af] underline-offset-4 hover:text-white hover:underline disabled:opacity-50">
        {resending ? "Sending verification email…" : "Resend verification email"}
      </button>

      <p className="mt-6 text-center text-xs text-[#f2f4f7]/50">
        Are you a studio freelancer?{" "}
        <Link href="/login/freelancer" className="text-[#d5dae0] hover:underline">
          Freelancer Login
        </Link>
      </p>
    </div>
  );
}

export default function ClientLoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#08090c] text-[#f2f4f7]">
      <Navbar />
      <main className="relative flex flex-1 items-center justify-center px-6 py-16">
        <div className="animate-pulse-aura pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(154,164,175,0.14),_transparent_55%)]" />
        <Suspense
          fallback={
            <div className="glass-panel rounded-3xl p-10 text-sm text-[#f2f4f7]/60">
              Loading portal...
            </div>
          }
        >
          <ClientLoginForm />
        </Suspense>
      </main>
    </div>
  );
}
