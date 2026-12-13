import { NextResponse } from "next/server";
import { z } from "zod";
import { createUserRecord } from "@/lib/store";
import { assertAuthConfigured, SESSION_COOKIE_NAME, signSessionToken } from "@/lib/server-auth";

const SignupSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").refine((email) => email.toLowerCase().endsWith("@gmail.com"), "Use a Gmail address ending in @gmail.com."),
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

    const token = signSessionToken({
      userId: user.id,
      role: user.role,
      email: user.email,
    });
    const response = NextResponse.json({ user }, { status: 201 });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not create account.";
    const status = message.includes("already exists") ? 409 : 503;
    return NextResponse.json(
      { error: message },
      { status }
    );
  }
}
