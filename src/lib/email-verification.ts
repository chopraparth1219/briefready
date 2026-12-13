import { createHash, randomBytes } from "crypto";
import nodemailer from "nodemailer";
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
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD?.replace(/\s/g, "");
  const from = process.env.SMTP_FROM_EMAIL?.trim() || user;
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !password || !from) {
    throw new Error("Email verification is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM_EMAIL in Vercel.");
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

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass: password },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  try {
    await transporter.sendMail({
      from,
      to: input.email,
      subject: "Verify your BriefReady email",
      text: `Hi ${input.name || "there"},\n\nVerify your email to finish setting up your BriefReady ${roleName} account:\n${verificationUrl}\n\nThis link expires in 24 hours. If you did not create this account, you can ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px;color:#f2f4f7;background:#08090c"><p style="letter-spacing:.18em;color:#9aa4af;font-size:12px">BRIEFREADY</p><h1 style="font-size:26px">Verify your email</h1><p>Hi ${name}, confirm this address to finish setting up your BriefReady ${roleName} account.</p><p style="margin:28px 0"><a href="${verificationUrl.toString()}" style="background:#e7ad84;border-radius:24px;padding:13px 22px;color:#17100d;text-decoration:none;font-weight:bold">Verify email address</a></p><p style="font-size:13px;color:#adb4bd">This link expires in 24 hours. If you did not create this account, ignore this email.</p></div>`,
    });
  } catch (error) {
    console.error("[email verification] SMTP delivery failed:", error instanceof Error ? error.message : "Unknown SMTP error");
    throw new Error("We could not send the verification email. Check the address or try again shortly.");
  } finally {
    transporter.close();
  }
}
