import { NextResponse } from "next/server";
import { z } from "zod";
import { createUserRecord, findUserByEmail } from "@/lib/store";
import { DEMO_ACCOUNTS } from "@/lib/demo-accounts";
import {
  SESSION_COOKIE_NAME,
  assertAuthConfigured,
  sanitizeUser,
  signSessionToken,
  verifyPassword,
} from "@/lib/server-auth";

const SigninSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").refine((email) => email.toLowerCase().endsWith("@gmail.com"), "Use a Gmail address ending in @gmail.com."),
  password: z.string().min(1, "Please enter your password."),
  role: z.enum(["freelancer", "client"]).optional(),
});

async function ensureDemoAccountsExist() {
  for (const account of Object.values(DEMO_ACCOUNTS)) {
    if (await findUserByEmail(account.email)) continue;
    try {
      await createUserRecord({
        email: account.email,
        password: account.password,
        name: account.name,
        role: account.role,
        specialty: account.specialty,
      });
    } catch (error) {
      // Another first-time demo sign-in may have created this shared account.
      if (!(error instanceof Error) || !error.message.includes("already exists")) throw error;
    }
  }
}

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

    const matchingDemo = Object.values(DEMO_ACCOUNTS).find(
      (account) =>
        account.role === parsed.data.role &&
        account.email === parsed.data.email.toLowerCase() &&
        account.password === parsed.data.password
    );
    if (matchingDemo) await ensureDemoAccountsExist();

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
