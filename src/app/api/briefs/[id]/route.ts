import { NextResponse } from "next/server";
import { getBriefById, getFreelancerContactById, getVersionsForBrief, markBriefRead } from "@/lib/store";
import { buildReportFromBrief } from "@/lib/pipeline";
import { getServerSession } from "@/lib/server-auth";
import { hasFreelancerAccepted } from "@/lib/brief-workflow";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ error: "Sign in to open this request." }, { status: 401 });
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

    if (session.role === "client") {
      const freelancer = await getFreelancerContactById(brief.freelancer_id);
      brief.assigned_freelancer = freelancer
        ? {
            ...freelancer,
            specialty: freelancer.specialty || brief.specialty,
            email: hasFreelancerAccepted(brief) ? freelancer.email : null,
          }
        : null;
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
    const session = await getServerSession();
    if (!session || session.role !== "freelancer") {
      return NextResponse.json({ error: "Freelancer sign-in required." }, { status: 401 });
    }
    const brief = await getBriefById(id);
    if (!brief || brief.freelancer_id !== session.userId) {
      return NextResponse.json({ error: "Brief not found." }, { status: 404 });
    }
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
