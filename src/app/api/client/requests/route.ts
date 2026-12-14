import { NextResponse } from "next/server";
import { z } from "zod";
import { findUserById, getAvailableSpecialties, listClientRequests, saveClientRequestDraft } from "@/lib/store";
import { getServerSession } from "@/lib/server-auth";
import { hasFreelancerAccepted } from "@/lib/brief-workflow";

const DraftSchema = z.object({
  id: z.string().optional(),
  freelancerId: z.string().min(1),
  specialty: z.string().trim().min(2),
  title: z.string().max(120).optional(),
  sourceText: z.string().max(20000),
});

async function getClientSession() {
  const session = await getServerSession();
  if (!session || session.role !== "client") return null;
  const user = await findUserById(session.userId);
  return user?.role === "client" ? { session, user } : null;
}

export async function GET() {
  try {
    const activeClient = await getClientSession();
    if (!activeClient) {
      return NextResponse.json({ error: "Client sign-in required." }, { status: 401 });
    }
    const requests = await listClientRequests(activeClient.user.id);
    const directory = await getAvailableSpecialties();
    const freelancerById = new Map(
      directory.flatMap((group) => group.freelancers.map((freelancer) => [
        freelancer.id,
        { ...freelancer, specialty: group.specialty },
      ] as const))
    );
    return NextResponse.json({
      requests: requests.map((brief) => ({
        ...brief,
        assigned_freelancer: (() => {
          const freelancer = freelancerById.get(brief.freelancer_id);
          if (!freelancer) return null;
          return {
            ...freelancer,
            email: hasFreelancerAccepted(brief) ? freelancer.email : null,
          };
        })(),
      })),
    });
  } catch (error) {
    console.error("[GET /api/client/requests] Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not load your requests." },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const activeClient = await getClientSession();
    if (!activeClient) {
      return NextResponse.json({ error: "Client sign-in required." }, { status: 401 });
    }
    const parsed = DraftSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request details." },
        { status: 400 }
      );
    }

    const draft = await saveClientRequestDraft({
      ...parsed.data,
      clientId: activeClient.user.id,
      clientName: activeClient.user.name,
      clientEmail: activeClient.user.email,
    });
    return NextResponse.json({ draft }, { status: 200 });
  } catch (error) {
    console.error("[POST /api/client/requests] Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not save your request." },
      { status: 503 }
    );
  }
}
