"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Sparkles,
  LayoutDashboard,
  UserCheck,
  ShieldCheck,
  PlusCircle,
} from "lucide-react";
import { useStoredSession, signOutUser } from "@/lib/auth";
import { formatSpecialtyLabel } from "@/lib/checklists";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const user = useStoredSession();
  const dashboardHref = user?.role === "client" ? "/client/dashboard" : "/dashboard";
  const dashboardLabel = user?.role === "client" ? "My Requests" : "Dashboard";

  const handleLogout = async () => {
    await signOutUser();
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#1a1512]/80 backdrop-blur-xl transition-colors duration-300">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link href="/" className="group flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#d4af37]/50 bg-[#d4af37]/10 text-[#d4af37] transition-transform duration-500 group-hover:scale-110 group-hover:rotate-12">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <span className="font-serif text-lg font-semibold tracking-[0.22em] text-[#f8f5f2]">
              BRIEFREADY
            </span>
            <span className="block text-[10px] uppercase tracking-[0.28em] text-[#d4af37]/80">
              Anti-Hallucination Intake
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-3 sm:gap-5">
          <Link
            href={dashboardHref}
            className={`flex items-center gap-1.5 text-xs uppercase tracking-widest transition-colors ${
              pathname.startsWith("/dashboard")
                ? "text-[#d4af37]"
                : "text-[#f8f5f2]/75 hover:text-[#f8f5f2]"
            }`}
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{dashboardLabel}</span>
          </Link>

          <Link
            href="/client/request"
            className={`flex items-center gap-1.5 text-xs uppercase tracking-widest transition-colors ${
              pathname.startsWith("/client/request")
                ? "text-[#e69c5d]"
                : "text-[#f8f5f2]/75 hover:text-[#f8f5f2]"
            }`}
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Hire Specialty</span>
          </Link>

          <Link
            href="/login/freelancer"
            className={`text-xs uppercase tracking-widest transition-colors ${
              pathname.startsWith("/login/freelancer")
                ? "text-[#d4af37]"
                : "text-[#f8f5f2]/75 hover:text-[#f8f5f2]"
            }`}
          >
            Freelancer
          </Link>

          <Link
            href="/login/client"
            className={`flex items-center gap-1.5 text-xs uppercase tracking-widest transition-colors ${
              pathname.startsWith("/login/client")
                ? "text-[#d4af37]"
                : "text-[#f8f5f2]/75 hover:text-[#f8f5f2]"
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Client Portal</span>
          </Link>

          {user ? (
            <div className="hidden items-center gap-3 border-l border-white/15 pl-4 md:flex">
              <div className="flex items-center gap-1.5 rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10 px-3 py-1 text-[11px] tracking-wider text-[#d4af37]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="uppercase">{user.role}</span>
                {user.role === "freelancer" ? (
                  <span className="max-w-[160px] truncate text-[#f8f5f2]/75">
                    • {formatSpecialtyLabel(user.specialty, user.niche ?? undefined)}
                  </span>
                ) : (
                  <span className="max-w-[130px] truncate text-[#f8f5f2]/75">
                    • {user.name}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="text-[11px] uppercase tracking-widest text-[#f8f5f2]/50 transition-colors hover:text-[#e69c5d]"
              >
                Sign Out
              </button>
            </div>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
