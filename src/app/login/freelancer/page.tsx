"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Loader2,
  Sparkles,
  Eye,
  EyeOff,
  AlertCircle,
  Briefcase,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { authenticateUser } from "@/lib/auth";

export default function FreelancerLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [specialty, setSpecialty] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null);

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
        role: "freelancer",
        specialty: mode === "signup" ? specialty : undefined,
        mode,
      });
      if (result.verificationRequired) {
        setMode("signin");
        setVerificationMessage(`We sent a verification link to ${result.email}. Open it before signing in.`);
        setLoading(false);
        return;
      }
      router.replace("/dashboard");
      router.refresh();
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
        body: JSON.stringify({ email, role: "freelancer" }),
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
    <div className="min-h-screen flex flex-col bg-[#08090c] text-[#f2f4f7]">
      <Navbar />
      <main className="relative flex flex-1 items-center justify-center px-6 py-16">
        <div className="animate-pulse-aura pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(213,218,224,0.14),_transparent_55%)]" />

        <div className="glass-panel animate-fade-in relative z-10 w-full max-w-lg rounded-3xl p-8 sm:p-10">
          <div className="mb-8 text-center">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.28em] text-[#d5dae0]">
              <Sparkles className="h-3.5 w-3.5" />
              Freelancer Studio Access
            </span>
            <h1 className="mt-2 font-serif text-3xl font-medium text-[#f2f4f7]">
              {mode === "signup" ? "Register Your Specialty" : "Studio Sign In"}
            </h1>
            <p className="mt-2 text-sm text-[#f2f4f7]/65">
              {mode === "signup"
                ? "Define your exact craft in your own words—clients will discover and request your specialty."
                : "Sign in with your verified studio email and password."}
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
                {m === "signin" ? "Sign In" : "Create Studio"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" ? (
              <>
                <div>
                  <label className="mb-1.5 block text-[11px] uppercase tracking-[0.22em] text-[#f2f4f7]/70">
                    Studio / Freelancer Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aria Montgomery"
                    className="w-full rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-sm text-[#f2f4f7] placeholder-[#f2f4f7]/35 outline-none focus:border-[#d5dae0]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-[#d5dae0]">
                    <Briefcase className="h-3.5 w-3.5" />
                    Your Freelancing Specialty (Custom)
                  </label>
                  <input
                    type="text"
                    required
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="Write your own specialty (e.g. 3D Product Rendering, Shopify Plus CRO, Brand Packaging...)"
                    className="w-full rounded-xl border border-[#d5dae0]/40 bg-black/40 px-4 py-3 text-sm text-[#f2f4f7] placeholder-[#f2f4f7]/35 outline-none focus:border-[#d5dae0]"
                  />
                  <p className="mt-1.5 text-[11px] text-[#f2f4f7]/50">
                    No fixed categories—your custom specialty becomes selectable by clients immediately.
                  </p>
                </div>
              </>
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
                placeholder="you@studio.com"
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
                    ? "Create Studio Account"
                    : "Sign In to Dashboard"}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {verificationMessage ? <p role="status" className="mt-4 rounded-xl border border-emerald-300/25 bg-emerald-300/10 p-3 text-xs leading-relaxed text-emerald-100">{verificationMessage}</p> : null}
          <button type="button" onClick={resendVerification} disabled={resending || !email.trim()} className="mt-4 w-full text-center text-xs text-[#9aa4af] underline-offset-4 hover:text-white hover:underline disabled:opacity-50">
            {resending ? "Sending verification email…" : "Resend verification email"}
          </button>

          {mode === "signin" ? (
            <div className="mt-5 rounded-xl border border-white/10 bg-black/30 p-3.5 text-[11px] text-[#f2f4f7]/60">
              Demo Freelancer: <span className="text-[#d5dae0]">atelier@briefready.studio</span>{" "}
              / Password: <span className="font-mono text-[#f2f4f7]/85">BriefReady!2026</span>
            </div>
          ) : null}

          <p className="mt-6 text-center text-xs text-[#f2f4f7]/50">
            Are you a client reviewing a brief?{" "}
            <Link href="/login/client" className="text-[#9aa4af] hover:underline">
              Open Client Portal
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
