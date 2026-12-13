import { NextResponse } from "next/server";
import { z } from "zod";
import { getBriefParticipant } from "@/lib/brief-access";
import { getServerSession } from "@/lib/server-auth";
import { updateBriefWorkflowStatus } from "@/lib/store";
import type { BriefStatus } from "@/lib/types";

const StatusSchema = z.object({ status: z.enum(["accepted", "declined", "needs_info", "in_progress", "completed"]) });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const active = await getBriefParticipant(id);
    if (!active) {
      const session = await getServerSession();
      return NextResponse.json({ error: session ? "Request not found." : "Freelancer sign-in required." }, { status: session ? 404 : 401 });
    }
    if (active.user.role !== "freelancer") return NextResponse.json({ error: "Only the assigned freelancer can update request status." }, { status: 403 });
    const parsed = StatusSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Choose a valid request status." }, { status: 400 });
    const brief = await updateBriefWorkflowStatus(active.brief, parsed.data.status as BriefStatus, active.user.name);
    return NextResponse.json({ brief });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update request status.";
    return NextResponse.json({ error: message }, { status: message.includes("not allowed") ? 409 : 503 });
  }
}
