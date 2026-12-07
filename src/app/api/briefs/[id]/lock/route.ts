import { NextResponse } from "next/server";
import { getBriefById, lockBriefVersion } from "@/lib/store";
import { buildReportFromBrief } from "@/lib/pipeline";
import { renderBriefPdfBuffer } from "@/lib/pdf/BriefPdfDocument";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const brief = await getBriefById(id);

    if (!brief) {
      return NextResponse.json({ error: "Brief not found." }, { status: 404 });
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
    const brief = await getBriefById(id);

    if (!brief) {
      return NextResponse.json({ error: "Brief not found." }, { status: 404 });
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
