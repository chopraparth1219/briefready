import { NextResponse } from "next/server";
import { z } from "zod";
import { createBriefRecord, findUserById } from "@/lib/store";
import { buildReportFromBrief } from "@/lib/pipeline";
import { getServerSession } from "@/lib/server-auth";

const AnalyzeRequestSchema = z.object({
  sourceText: z
    .string()
    .trim()
    .min(10, "Please paste at least 10 characters from the client's message."),
  specialty: z.string().trim().min(2).optional(),
  niche: z.enum(["web_dev", "design", "copywriting"]).optional(),
  title: z.string().optional(),
  clientName: z.string().optional(),
  clientEmail: z.string().optional(),
  freelancerId: z.string().optional(),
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
    let activeUser = session ? await findUserById(session.userId) : null;
    if (!activeUser && parsed.data.freelancerId) {
      activeUser = await findUserById(parsed.data.freelancerId);
    }

    const brief = await createBriefRecord({
      sourceText: parsed.data.sourceText,
      specialty:
        parsed.data.specialty ||
        (activeUser?.role === "freelancer" ? activeUser.specialty ?? undefined : undefined),
      niche: parsed.data.niche,
      title: parsed.data.title,
      clientId: session?.role === "client" ? session.userId : null,
      clientName:
        parsed.data.clientName ||
        (session?.role === "client" ? activeUser?.name : undefined),
      clientEmail:
        parsed.data.clientEmail ||
        (session?.role === "client" ? activeUser?.email : undefined),
      freelancerId:
        parsed.data.freelancerId ||
        (session?.role === "freelancer" ? session.userId : undefined),
    });

    const report = buildReportFromBrief(brief);

    return NextResponse.json({ brief, report }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/analyze] Error:", error);
    return NextResponse.json(
      { error: "Failed to analyze client brief." },
      { status: 500 }
    );
  }
}
