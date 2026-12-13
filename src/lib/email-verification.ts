import { createHash, randomBytes } from "crypto";
import { saveEmailVerificationChallenge } from "@/lib/store";

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char] ?? char);
}

export async function sendVerificationEmail(input: {
  userId: string;
  email: string;
  name: string;
  role: "freelancer" | "client";
  appUrl: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !from) {
    throw new Error("Email verification is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL in Vercel.");
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + VERIFICATION_TTL_MS).toISOString();
  const saved = await saveEmailVerificationChallenge(input.userId, tokenHash, expiresAt);
  if (!saved) throw new Error("This email address is already verified. Please sign in.");

  const verificationUrl = new URL("/api/auth/verification/confirm", input.appUrl);
  verificationUrl.searchParams.set("token", token);
  const name = escapeHtml(input.name || "there");
  const roleName = input.role === "freelancer" ? "freelancer" : "client";

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.email],
      subject: "Verify your BriefReady email",
      text: `Hi ${input.name || "there"},\n\nVerify your email to finish setting up your BriefReady ${roleName} account:\n${verificationUrl}\n\nThis link expires in 24 hours. If you did not create this account, you can ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px;color:#f2f4f7;background:#08090c"><p style="letter-spacing:.18em;color:#9aa4af;font-size:12px">BRIEFREADY</p><h1 style="font-size:26px">Verify your email</h1><p>Hi ${name}, confirm this address to finish setting up your BriefReady ${roleName} account.</p><p style="margin:28px 0"><a href="${verificationUrl.toString()}" style="background:#e7ad84;border-radius:24px;padding:13px 22px;color:#17100d;text-decoration:none;font-weight:bold">Verify email address</a></p><p style="font-size:13px;color:#adb4bd">This link expires in 24 hours. If you did not create this account, ignore this email.</p></div>`,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const details = await response.text().catch(() => "");
    console.error("[email verification] Provider rejected delivery:", response.status, details.slice(0, 500));
    throw new Error("We could not send the verification email. Check the address or try again shortly.");
  }
}
