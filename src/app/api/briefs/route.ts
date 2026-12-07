import { NextResponse } from "next/server";
import { z } from "zod";
import { createBriefRecord, listBriefs } from "@/lib/store";
import { buildReportFromBrief } from "@/lib/pipeline";

const CreateBriefSchema = z.object({
  sourceText: z.string().trim().min(10),
  specialty: z.string().trim().min(2).optional(),
  niche: z.enum(["web_dev", "design", "copywriting"]).optional(),
  title: z.string().optional(),
  clientId: z.string().optional(),
  clientName: z.string().optional(),
  clientEmail: z.string().optional(),
  freelancerId: z.string().optional(),
});

export async function GET() {
  try {
    const briefs = await listBriefs();
    return NextResponse.json({ briefs });
  } catch (error) {
    console.error("[GET /api/briefs] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch briefs." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CreateBriefSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid brief payload" },
        { status: 400 }
      );
    }

    const brief = await createBriefRecord(parsed.data);
    const report = buildReportFromBrief(brief);

    return NextResponse.json({ brief, report }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/briefs] Error:", error);
    return NextResponse.json(
      { error: "Failed to create brief." },
      { status: 500 }
    );
  }
}
