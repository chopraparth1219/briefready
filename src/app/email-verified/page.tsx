import Link from "next/link";
import { CheckCircle2, CircleAlert, MailCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";

export default async function EmailVerifiedPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; role?: string }>;
}) {
  const params = await searchParams;
  const success = params.status === "success";
  const role = params.role === "client" ? "client" : "freelancer";
  const loginHref = `/login/${role}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#08090c] text-[#f2f4f7]">
      <Navbar />
      <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-6 py-16">
        <section className="glass-panel w-full rounded-3xl p-8 text-center sm:p-10">
          {success ? <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-300" /> : params.status === "expired" ? <MailCheck className="mx-auto h-12 w-12 text-amber-200" /> : <CircleAlert className="mx-auto h-12 w-12 text-rose-300" />}
          <h1 className="mt-4 font-serif text-3xl text-white">
            {success ? "Email verified" : params.status === "expired" ? "Verification link expired" : "Could not verify email"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-white/60">
            {success
              ? "Your email is confirmed. You can now sign in to BriefReady."
              : params.status === "expired"
                ? "Request a new verification link from your sign-in page and use it within 24 hours."
                : "This verification link is invalid or has already been used. Sign in to request a fresh link."}
          </p>
          <Link href={loginHref} className="btn-luxury-outline mt-6 inline-flex rounded-full px-6 py-3 text-xs uppercase tracking-widest">
            Continue to {role} sign in
          </Link>
        </section>
      </main>
    </div>
  );
}
