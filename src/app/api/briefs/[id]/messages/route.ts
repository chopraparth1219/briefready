import { NextResponse } from "next/server";
import { z } from "zod";
import { createBriefMessage, listBriefMessages } from "@/lib/store";
import { getBriefParticipant } from "@/lib/brief-access";
import { getServerSession } from "@/lib/server-auth";

export const runtime = "nodejs";

const MessageSchema = z.object({
  body: z.string().trim().min(1, "Write a message before sending.").max(4000, "Messages must be 4,000 characters or less."),
  clientMessageId: z.string().uuid(),
});

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const active = await getBriefParticipant(id);
    if (!active) {
      const session = await getServerSession();
      return NextResponse.json({ error: session ? "This request is not available to your account." : "Sign in to open this conversation." }, { status: session ? 404 : 401 });
    }
    return NextResponse.json({ messages: await listBriefMessages(id) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load messages." }, { status: 503 });
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const active = await getBriefParticipant(id);
    if (!active) {
      const session = await getServerSession();
      return NextResponse.json({ error: session ? "This request is not available to your account." : "Sign in to send a message." }, { status: session ? 404 : 401 });
    }
    const parsed = MessageSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid message." }, { status: 400 });
    const message = await createBriefMessage({
      briefId: id,
      senderId: active.user.id,
      senderName: active.user.name,
      senderRole: active.user.role,
      clientMessageId: parsed.data.clientMessageId,
      body: parsed.data.body,
    });
    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not send the message." }, { status: 503 });
  }
}
