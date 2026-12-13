import { NextResponse } from "next/server";
import { getBriefById, lockBriefVersion } from "@/lib/store";
import { buildReportFromBrief } from "@/lib/pipeline";
import { renderBriefPdfBuffer } from "@/lib/pdf/BriefPdfDocument";
import { getServerSession } from "@/lib/server-auth";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getServerSession();
    if (!session || session.role !== "freelancer") {
      return NextResponse.json({ error: "Freelancer sign-in required." }, { status: 401 });
    }
    const brief = await getBriefById(id);

    if (!brief) {
      return NextResponse.json({ error: "Brief not found." }, { status: 404 });
    }
    if (brief.freelancer_id !== session.userId) {
      return NextResponse.json({ error: "Brief not found." }, { status: 404 });
    }
    if (brief.status !== "locked" && !["accepted", "in_progress", "completed"].includes(brief.status)) {
      return NextResponse.json({ error: "Accept the request before locking its final brief." }, { status: 409 });
    }
    if (brief.status !== "locked" && brief.gaps.some((gap) => gap.status !== "confirmed")) {
      return NextResponse.json({ error: "Resolve each question or approve its assumption before locking the brief." }, { status: 409 });
    }

    const report = buildReportFromBrief(brief);
    const { brief: lockedBrief, version } = await lockBriefVersion(
      brief,
      report
    );

    return NextResponse.json({ brief: lockedBrief, version, report });
  } catch (error) {
    console.error("[POST /api/briefs/[id]/lock] Error:", error);
    return NextResponse.json(
      { error: "Failed to lock brief version." },
      { status: 500 }
    );
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ error: "Sign in to download this brief." }, { status: 401 });
    }
    const brief = await getBriefById(id);

    if (!brief) {
      return NextResponse.json({ error: "Brief not found." }, { status: 404 });
    }
    const isFreelancerOwner = session.role === "freelancer" && brief.freelancer_id === session.userId;
    const isClientOwner = session.role === "client" && brief.client_id === session.userId;
    if (!isFreelancerOwner && !isClientOwner) {
      return NextResponse.json({ error: "Brief not found." }, { status: 404 });
    }
    if (brief.status !== "locked") {
      return NextResponse.json({ error: "The brief must be locked before downloading its final PDF." }, { status: 409 });
    }

    const pdfBuffer = await renderBriefPdfBuffer(brief);
    const uint8 = new Uint8Array(pdfBuffer);

    return new NextResponse(uint8, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="briefready-${brief.id.slice(0, 8)}.pdf"`,
      },
    });
  } catch (error) {
    console.error("[GET /api/briefs/[id]/lock] PDF Error:", error);
    return NextResponse.json(
      { error: "Failed to generate PDF." },
      { status: 500 }
    );
  }
}
