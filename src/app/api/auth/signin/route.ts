import { NextResponse } from "next/server";
import { z } from "zod";
import { findUserByEmail } from "@/lib/store";
import {
  SESSION_COOKIE_NAME,
  assertAuthConfigured,
  sanitizeUser,
  signSessionToken,
  verifyPassword,
} from "@/lib/server-auth";

const SigninSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
  role: z.enum(["freelancer", "client"]).optional(),
});

export async function POST(request: Request) {
  try {
    assertAuthConfigured();
    const body = await request.json();
    const parsed = SigninSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials." },
        { status: 400 }
      );
    }

    const storedUser = await findUserByEmail(parsed.data.email);
    if (!storedUser) {
      return NextResponse.json(
        { error: "No account found with that email address." },
        { status: 401 }
      );
    }

    if (parsed.data.role && storedUser.role !== parsed.data.role) {
      return NextResponse.json(
        {
          error: `This account is registered as a ${storedUser.role}. Please sign in through the ${storedUser.role} portal.`,
        },
        { status: 403 }
      );
    }

    const passwordValid = verifyPassword(
      parsed.data.password,
      storedUser.passwordHash
    );

    if (!passwordValid) {
      return NextResponse.json(
        {
          error: "Incorrect password. Please check your password and try again.",
        },
        { status: 401 }
      );
    }

    if (!storedUser.email_verified_at) {
      return NextResponse.json(
        {
          error: "Please verify your email before signing in. Open the link we emailed you or use Resend verification email below.",
          code: "EMAIL_NOT_VERIFIED",
        },
        { status: 403 }
      );
    }

    const user = sanitizeUser(storedUser);
    const token = signSessionToken({
      userId: user.id,
      role: user.role,
      email: user.email,
    });

    const response = NextResponse.json({ user }, { status: 200 });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (err) {
    console.error("[POST /api/auth/signin] Error:", err);
    return NextResponse.json(
      { error: "Authentication failed." },
      { status: 500 }
    );
  }
}
