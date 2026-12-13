import { NextResponse } from "next/server";
import { z } from "zod";
import { createUserRecord } from "@/lib/store";
import { assertAuthConfigured } from "@/lib/server-auth";
import { sendVerificationEmail } from "@/lib/email-verification";

const SignupSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters long."),
  name: z.string().trim().min(2, "Please enter your name or studio name."),
  role: z.enum(["freelancer", "client"]),
  specialty: z.string().trim().optional().nullable(),
});

export async function POST(request: Request) {
  try {
    assertAuthConfigured();
    const body = await request.json();
    const parsed = SignupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid signup details." },
        { status: 400 }
      );
    }

    if (
      parsed.data.role === "freelancer" &&
      (!parsed.data.specialty || parsed.data.specialty.trim().length < 2)
    ) {
      return NextResponse.json(
        { error: "Please enter your freelancing specialty." },
        { status: 400 }
      );
    }

    const user = await createUserRecord({
      email: parsed.data.email,
      password: parsed.data.password,
      name: parsed.data.name,
      role: parsed.data.role,
      specialty:
        parsed.data.role === "freelancer"
          ? parsed.data.specialty?.trim() ?? null
          : null,
    });

    await sendVerificationEmail({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      appUrl: process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin,
    });
    return NextResponse.json(
      { verificationRequired: true, email: user.email },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not create account.";
    const status = message.includes("already exists") ? 409 : 503;
    return NextResponse.json(
      { error: message, code: "SIGNUP_OR_EMAIL_DELIVERY_FAILED" },
      { status }
    );
  }
}
