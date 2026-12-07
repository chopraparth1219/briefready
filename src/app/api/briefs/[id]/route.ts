import { NextResponse } from "next/server";
import { getBriefById, getVersionsForBrief, markBriefRead } from "@/lib/store";
import { buildReportFromBrief } from "@/lib/pipeline";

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

    const report = buildReportFromBrief(brief);
    const versions = await getVersionsForBrief(id);

    return NextResponse.json({ brief, report, versions });
  } catch (error) {
    console.error("[GET /api/briefs/[id]] Error:", error);
    return NextResponse.json(
      { error: "Failed to load brief." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    if (body?.markRead) {
      const updated = await markBriefRead(id);
      if (!updated) {
        return NextResponse.json({ error: "Brief not found." }, { status: 404 });
      }
      return NextResponse.json({ brief: updated });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[PATCH /api/briefs/[id]] Error:", error);
    return NextResponse.json(
      { error: "Failed to update brief." },
      { status: 500 }
    );
  }
}
