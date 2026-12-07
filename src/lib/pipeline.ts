import type { BriefAnalysisReport, BriefRecord } from "./types";

export function buildReportFromBrief(brief: BriefRecord): BriefAnalysisReport {
  const confirmedCount = brief.gaps.filter((g) => g.status === "confirmed").length;
  const amberCount = brief.gaps.filter((g) => g.status === "amber").length;
  const redCount = brief.gaps.filter((g) => g.status === "red").length;
  const estimatedRiskHours = brief.gaps
    .filter((g) => g.status !== "confirmed")
    .reduce((acc, g) => acc + g.guess_cost_hours, 0);

  return {
    niche: brief.project_type,
    specialty: brief.specialty,
    totalChecklistItems: brief.gaps.length,
    confirmedCount,
    amberCount,
    redCount,
    estimatedRiskHours,
    verifiedQuotes: brief.verified_quotes,
    gaps: brief.gaps,
    llmMode: brief.llm_mode,
    analyzedAt: brief.updated_at,
  };
}
