import { NextResponse } from "next/server";
import { z } from "zod";
import { getBriefParticipant } from "@/lib/brief-access";
import { getServerSession } from "@/lib/server-auth";
import { assessScopeChange } from "@/lib/llm/scope-change";
import { createScopeChange, getVersionsForBrief, listScopeChanges, reviewScopeChange } from "@/lib/store";

export const runtime = "nodejs";
export const maxDuration = 45;

const CreateSchema = z.object({
  proposal: z.string().trim().min(10, "Describe the proposed change in at least 10 characters.").max(3000, "Keep the proposed change under 3,000 characters."),
  submissionId: z.string().uuid(),
});
const ReviewSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["accepted", "declined"]),
  note: z.string().trim().max(800).optional(),
});

async function authorize(id: string) {
  const active = await getBriefParticipant(id);
  if (active) return { active };
  const session = await getServerSession();
  return { response: NextResponse.json({ error: session ? "Request not found." : "Sign in to review scope changes." }, { status: session ? 404 : 401 }) };
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const auth = await authorize(id);
    if (auth.response) return auth.response;
    return NextResponse.json({ changes: await listScopeChanges(id) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load scope changes." }, { status: 503 });
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const auth = await authorize(id);
    if (auth.response) return auth.response;
    const { active } = auth;
    if (active.brief.status !== "locked") return NextResponse.json({ error: "Lock a brief version before requesting a scope comparison." }, { status: 409 });
    const parsed = CreateSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid scope request." }, { status: 400 });
    const versions = await getVersionsForBrief(id);
    const lockedVersion = versions.find((version) => version.locked);
    if (!lockedVersion) return NextResponse.json({ error: "A locked brief snapshot is required before comparison." }, { status: 409 });
    const assessment = await assessScopeChange(parsed.data.proposal, lockedVersion.report_json);
    const change = await createScopeChange({
      brief_id: id,
      proposed_by: active.user.id,
      submission_id: parsed.data.submissionId,
      proposer_name: active.user.name,
      proposal_text: parsed.data.proposal,
      classification: assessment.classification,
      rationale: assessment.rationale,
      matched_scope_excerpt: assessment.matched_scope_excerpt,
      impact_questions: assessment.impact_questions,
    });
    return NextResponse.json({ change }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Scope comparison failed. Your brief is unchanged." }, { status: 503 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const auth = await authorize(id);
    if (auth.response) return auth.response;
    const { active } = auth;
    if (active.user.role !== "freelancer") return NextResponse.json({ error: "Only the assigned freelancer can review a proposed change." }, { status: 403 });
    const parsed = ReviewSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Choose a valid review decision." }, { status: 400 });
    const change = await reviewScopeChange({ id: parsed.data.id, briefId: id, status: parsed.data.status, note: parsed.data.note || null });
    if (!change) return NextResponse.json({ error: "This scope proposal has already been reviewed." }, { status: 409 });
    return NextResponse.json({ change });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save the review." }, { status: 503 });
  }
}
