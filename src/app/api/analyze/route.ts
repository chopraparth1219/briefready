import { NextResponse } from "next/server";
import { z } from "zod";
import { createBriefRecord, findUserById } from "@/lib/store";
import { buildReportFromBrief } from "@/lib/pipeline";
import { getServerSession } from "@/lib/server-auth";

export const runtime = "nodejs";
export const maxDuration = 60;

const AnalyzeRequestSchema = z.object({
  sourceText: z
    .string()
    .trim()
    .min(10, "Please paste at least 10 characters from the client's message.")
    .max(30000, "Keep the client brief under 30,000 characters."),
  specialty: z.string().trim().min(2).max(120).optional(),
  niche: z.enum(["web_dev", "design", "copywriting"]).optional(),
  title: z.string().max(160).optional(),
  clientName: z.string().max(100).optional(),
  clientEmail: z.string().max(254).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = AnalyzeRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid analysis payload",
        },
        { status: 400 }
      );
    }

    const session = await getServerSession();
    if (!session || session.role !== "freelancer") {
      return NextResponse.json({ error: "Freelancer sign-in required." }, { status: 401 });
    }
    const activeUser = await findUserById(session.userId);
    if (!activeUser || activeUser.role !== "freelancer") {
      return NextResponse.json({ error: "Freelancer account not found." }, { status: 401 });
    }

    const brief = await createBriefRecord({
      sourceText: parsed.data.sourceText,
      specialty:
        parsed.data.specialty ||
        (activeUser?.role === "freelancer" ? activeUser.specialty ?? undefined : undefined),
      niche: parsed.data.niche,
      title: parsed.data.title,
      clientId: null,
      clientName: parsed.data.clientName,
      clientEmail: parsed.data.clientEmail,
      freelancerId: session.userId,
    });

    const report = buildReportFromBrief(brief);

    return NextResponse.json({ brief, report }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/analyze] Error:", error);
    const message =
      error instanceof Error &&
      (error.message.includes("not configured") || error.message.includes("AI analysis") || error.message.includes("AI follow-up"))
        ? error.message
        : "Could not analyze and save the brief. Please try again.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
