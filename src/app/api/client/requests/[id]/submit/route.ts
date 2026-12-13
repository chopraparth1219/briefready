import { NextResponse } from "next/server";
import { findUserById, submitClientRequestDraft } from "@/lib/store";
import { getServerSession } from "@/lib/server-auth";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession();
    if (!session || session.role !== "client") {
      return NextResponse.json({ error: "Client sign-in required." }, { status: 401 });
    }
    const client = await findUserById(session.userId);
    if (!client || client.role !== "client") {
      return NextResponse.json({ error: "Client account not found." }, { status: 401 });
    }
    const { id } = await context.params;
    const brief = await submitClientRequestDraft(id, client.id);
    return NextResponse.json({ brief }, { status: 200 });
  } catch (error) {
    console.error("[POST /api/client/requests/[id]/submit] Error:", error);
    const message = error instanceof Error ? error.message : "Could not submit your request.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
