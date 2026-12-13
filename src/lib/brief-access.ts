import { findUserById, getBriefById } from "@/lib/store";
import { getServerSession } from "@/lib/server-auth";
import type { BriefRecord, StoredUserRecord } from "@/lib/types";

export async function getBriefParticipant(briefId: string): Promise<{
  brief: BriefRecord;
  user: StoredUserRecord;
} | null> {
  const session = await getServerSession();
  if (!session) return null;
  const user = await findUserById(session.userId);
  if (!user || user.role !== session.role) return null;
  const brief = await getBriefById(briefId);
  if (!brief || (brief.status === "draft" && user.role !== "client")) return null;
  const participant = user.role === "client"
    ? brief.client_id === user.id
    : brief.freelancer_id === user.id;
  return participant ? { brief, user } : null;
}
