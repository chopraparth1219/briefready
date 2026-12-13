import { NextResponse } from "next/server";
import { z } from "zod";
import { findUserById, getBriefById, updateBriefRecord } from "@/lib/store";
import { mergeReply } from "@/lib/mergeReply";
import { buildReportFromBrief } from "@/lib/pipeline";
import { getServerSession } from "@/lib/server-auth";

export const runtime = "nodejs";
export const maxDuration = 60;

const ReplySchema = z.object({
  freeformReply: z.string().max(4000).optional(),
  clientName: z.string().max(100).optional(),
  clientEmail: z.string().max(254).optional(),
  clientNotes: z.string().max(4000).optional(),
  gapReplies: z
    .array(
      z.object({
        gapId: z.string().min(1).max(160).optional(),
        checklistItemId: z.string().max(120).optional(),
        answer: z.string().max(1500).optional(),
        approveAssumption: z.boolean().optional(),
      })
    )
    .max(30)
    .optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const brief = await getBriefById(id);

    if (!brief) {
      return NextResponse.json({ error: "Brief not found." }, { status: 404 });
    }

    if (brief.status === "locked") {
      return NextResponse.json(
        { error: "This brief is locked and cannot be modified." },
        { status: 409 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Send a valid JSON reply." }, { status: 400 });
    }
    const parsed = ReplySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid reply payload." },
        { status: 400 }
      );
    }

    const session = await getServerSession();
    if (!session || session.role !== "client" || brief.client_id !== session.userId) {
      return NextResponse.json({ error: "Sign in to the client account that owns this request." }, { status: 403 });
    }
    const actor = await findUserById(session.userId);

    const merged = await mergeReply(brief, {
      freeformReply: parsed.data.freeformReply,
      gapReplies: parsed.data.gapReplies,
      clientName: parsed.data.clientName,
      clientEmail: parsed.data.clientEmail,
      clientNotes: parsed.data.clientNotes,
      actorName: actor?.name ?? parsed.data.clientName ?? brief.client_name ?? undefined,
      actorEmail: actor?.email ?? parsed.data.clientEmail ?? brief.client_email ?? undefined,
    });

    const nextChanges = merged.changeEvent
      ? [merged.changeEvent, ...(brief.client_changes ?? [])].slice(0, 25)
      : brief.client_changes ?? [];

    const updatedBrief = await updateBriefRecord(
      {
        ...brief,
        client_name:
          parsed.data.clientName !== undefined
            ? parsed.data.clientName.trim() || null
            : brief.client_name,
        client_email:
          parsed.data.clientEmail !== undefined
            ? parsed.data.clientEmail.trim() || null
            : brief.client_email,
        client_notes:
          parsed.data.clientNotes !== undefined
            ? parsed.data.clientNotes.trim() || null
            : brief.client_notes,
        source_text: merged.updatedSourceText,
        gaps: merged.gaps,
        verified_quotes: merged.verifiedQuotes,
        llm_mode: merged.llmMode,
        status: brief.status === "needs_info" ? "pending_client" : brief.status,
        client_changes: nextChanges,
      },
      {
        isClientChange: Boolean(merged.changeEvent),
        eventSummary: merged.changeEvent?.summary ?? "Client updated brief",
      }
    );

    const report = buildReportFromBrief(updatedBrief);

    return NextResponse.json({ brief: updatedBrief, report });
  } catch (error) {
    console.error("[POST /api/briefs/[id]/reply] Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not save the client reply. Try again." },
      { status: 503 }
    );
  }
}
