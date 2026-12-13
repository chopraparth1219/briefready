import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { verifyUserEmailWithTokenHash } from "@/lib/store";

function validToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{40,60}$/.test(token);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token")?.trim() ?? "";
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    return NextResponse.redirect(new URL("/email-verified?status=invalid", url));
  }

  // Keep this as a GET confirmation page so email security scanners that
  // automatically open links do not consume the one-time token.
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Verify your BriefReady email</title><style>body{margin:0;background:#08090c;color:#f2f4f7;font:16px Arial,sans-serif;display:grid;min-height:100vh;place-items:center}.card{max-width:480px;margin:24px;padding:40px;border:1px solid #ffffff24;border-radius:24px;background:#ffffff08;text-align:center}h1{font-family:Georgia,serif;font-weight:400}p{color:#aeb5be;line-height:1.6}button{margin-top:16px;border:0;border-radius:24px;padding:14px 24px;background:#e7ad84;color:#17100d;font-weight:700;cursor:pointer}</style></head><body><main class="card"><p style="letter-spacing:.2em;color:#e7ad84">BRIEFREADY</p><h1>Confirm your email</h1><p>Confirm this address to activate your BriefReady account. This link expires in 24 hours.</p><form method="post"><input type="hidden" name="token" value="${token}"><button type="submit">Verify email address</button></form></main></body></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store, max-age=0",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      },
    }
  );
}

export async function POST(request: Request) {
  const formData = await request.formData().catch(() => null);
  const token = String(formData?.get("token") ?? "").trim();
  const url = new URL(request.url);
  if (!validToken(token)) {
    return NextResponse.redirect(new URL("/email-verified?status=invalid", url));
  }
  try {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const user = await verifyUserEmailWithTokenHash(tokenHash);
    if (!user) {
      return NextResponse.redirect(new URL("/email-verified?status=expired", url));
    }
    return NextResponse.redirect(
      new URL(`/email-verified?status=success&role=${user.role}`, url)
    );
  } catch (error) {
    console.error("[email verification] Could not verify address:", error);
    return NextResponse.redirect(new URL("/email-verified?status=error", url));
  }
}
