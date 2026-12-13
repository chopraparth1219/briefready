import { NextResponse } from "next/server";
import { z } from "zod";
import { findUserByEmail } from "@/lib/store";
import { sendVerificationEmail } from "@/lib/email-verification";

const ResendSchema = z.object({
  email: z.string().trim().email(),
  role: z.enum(["freelancer", "client"]),
});

export async function POST(request: Request) {
  const parsed = ResendSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  try {
    const user = await findUserByEmail(parsed.data.email);
    if (user && user.role === parsed.data.role && !user.email_verified_at) {
      await sendVerificationEmail({
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        appUrl: process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin,
      });
    }
    return NextResponse.json({
      message: "If this address has an unverified account, a new verification email is on its way.",
    });
  } catch (error) {
    console.error("[email verification] Could not resend verification:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not send verification email. Try again shortly." },
      { status: 503 }
    );
  }
}
