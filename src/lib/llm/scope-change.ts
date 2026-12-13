import { z } from "zod";
import type { ScopeClassification } from "../types";

const AssessmentSchema = z.object({
  classification: z.enum(["in_scope", "new_scope", "unclear"]),
  rationale: z.string().trim().min(20).max(900),
  matched_scope_excerpt: z.string().trim().max(500).nullable(),
  impact_questions: z.array(z.string().trim().min(5).max(240)).max(3),
});

export type ScopeAssessment = z.infer<typeof AssessmentSchema>;

function collectStrings(value: unknown, output: string[] = []): string[] {
  if (typeof value === "string") output.push(value);
  else if (Array.isArray(value)) value.forEach((item) => collectStrings(item, output));
  else if (value && typeof value === "object") Object.values(value).forEach((item) => collectStrings(item, output));
  return output;
}

export async function assessScopeChange(
  proposal: string,
  lockedSnapshot: unknown
): Promise<ScopeAssessment> {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    if (process.env.NODE_ENV === "production" && process.env.MOCK_LLM !== "1") {
      throw new Error("AI scope review is not configured. Please try again after AI is available.");
    }
    return {
      classification: "unclear" as ScopeClassification,
      rationale: "Demo mode cannot compare this proposal with AI. A freelancer must review it against the locked brief.",
      matched_scope_excerpt: null,
      impact_questions: ["Which part of the locked brief should this change update?"],
    };
  }

  const baseline = JSON.stringify(lockedSnapshot).slice(0, 18000);
  const response = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify({
      model: "deepseek-flash",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "Compare a proposed project change with the provided locked brief. Return a suggestion, never a legal or final decision. Use in_scope only when the locked brief clearly covers the requested work; use new_scope when it adds deliverables or changes constraints; use unclear when evidence is insufficient. Include one short exact excerpt from the locked brief as matched_scope_excerpt only when one supports the classification. Ask up to three short impact questions if more context is needed. Do not invent facts. Return strict JSON with classification, rationale, matched_scope_excerpt (string or null), and impact_questions (array of strings).",
        },
        { role: "user", content: JSON.stringify({ locked_brief: baseline, proposed_change: proposal }) },
      ],
    }),
  });
  if (!response.ok) throw new Error("AI scope review returned an error. Your proposal has not been lost.");
  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("AI scope review returned no result. Your proposal has not been lost.");
  const parsed = AssessmentSchema.parse(JSON.parse(content));
  const excerpt = parsed.matched_scope_excerpt?.trim() || null;
  const supported = excerpt ? collectStrings(lockedSnapshot).some((part) => part.includes(excerpt)) : false;
  return {
    ...parsed,
    classification: parsed.classification === "in_scope" && !supported ? "unclear" : parsed.classification,
    matched_scope_excerpt: supported ? excerpt : null,
    rationale: parsed.classification === "in_scope" && !supported
      ? "The model did not return a verifiable excerpt from the locked brief, so this needs a freelancer review. " + parsed.rationale
      : parsed.rationale,
  };
}
