import type { BriefRecord } from "@/lib/types";

export function hasFreelancerAccepted(
  brief: Pick<BriefRecord, "status" | "client_changes">
): boolean {
  if (["accepted", "in_progress", "completed", "locked"].includes(brief.status)) {
    return true;
  }

  return (brief.client_changes ?? []).some(
    (change) => change.summary === "Request status changed to accepted"
  );
}
