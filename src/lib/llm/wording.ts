import { z } from "zod";
import { getChecklistForNiche } from "../checklists";
import type { GapItem, Niche } from "../types";

const WordingSchema = z.object({
  wordings: z.array(
    z.object({
      checklist_item_id: z.string(),
      question_text: z.string(),
      assumption_text: z.string(),
    })
  ),
});

function buildDeterministicWording(
  gap: GapItem,
  fallbackAssumption: string
): { question_text: string; assumption_text: string } {
  const question_text =
    gap.status === "amber" && gap.quote
      ? `You noted "${gap.quote}" regarding ${gap.label} — could you confirm the exact deliverable details so we can lock scope?`
      : `Could you clarify your requirements for ${gap.label}?`;

  const cleanAssumption = fallbackAssumption.replace(/\.$/, "");
  const assumption_text = `If we don't hear from you, we will assume ${cleanAssumption}.`;

  return { question_text, assumption_text };
}

/**
 * Step 4: LLM Wording Generation.
 *
 * Passes ONLY the gap labels and fallback assumptions (never the full checklist
 * or confirmed items) to DeepSeek to craft polished client-facing questions and
 * "If we don't hear from you, we will assume X" statements.
 */
export async function generateGapWording(
  niche: Niche,
  gaps: GapItem[]
): Promise<GapItem[]> {
  const checklist = getChecklistForNiche(niche);
  const checklistById = new Map(checklist.map((c) => [c.id, c]));

  const needsWording = gaps.filter(
    (g) => g.status !== "confirmed" && (!g.question_text || !g.assumption_text)
  );

  if (needsWording.length === 0) {
    return gaps;
  }

  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  const forceMock = process.env.MOCK_LLM === "1" || !apiKey;

  if (!forceMock) {
    try {
      const payload = needsWording.map((g) => ({
        checklist_item_id: g.checklist_item_id,
        label: g.label,
        status: g.status,
        vague_quote: g.quote,
        fallbackAssumption:
          checklistById.get(g.checklist_item_id)?.fallbackAssumption ??
          "standard industry baseline",
      }));

      const response = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "deepseek-chat",
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'You write concise, polite client intake questions for an exclusive studio brief. For each gap label provided, return a crisp question_text and an assumption_text starting with "If we don\'t hear from you, we will assume ...". Return strict JSON: {"wordings":[{"checklist_item_id":"...","question_text":"...","assumption_text":"..."}]}.',
            },
            {
              role: "user",
              content: JSON.stringify(payload),
            },
          ],
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const raw = data?.choices?.[0]?.message?.content;
        if (typeof raw === "string") {
          const parsed = WordingSchema.parse(JSON.parse(raw));
          const wordingMap = new Map(
            parsed.wordings.map((w) => [w.checklist_item_id, w])
          );

          return gaps.map((gap) => {
            if (gap.status === "confirmed") return gap;
            const custom = wordingMap.get(gap.checklist_item_id);
            const fallback =
              checklistById.get(gap.checklist_item_id)?.fallbackAssumption ??
              "a standard studio baseline";
            const deterministic = buildDeterministicWording(gap, fallback);

            return {
              ...gap,
              question_text:
                gap.question_text ?? custom?.question_text ?? deterministic.question_text,
              assumption_text:
                gap.assumption_text ??
                custom?.assumption_text ??
                deterministic.assumption_text,
            };
          });
        }
      }
    } catch (err) {
      console.warn("[BriefReady] DeepSeek wording fallback to deterministic:", err);
    }
  }

  return gaps.map((gap) => {
    if (gap.status === "confirmed") return gap;
    const fallback =
      checklistById.get(gap.checklist_item_id)?.fallbackAssumption ??
      "a standard studio baseline";
    const deterministic = buildDeterministicWording(gap, fallback);

    return {
      ...gap,
      question_text: gap.question_text ?? deterministic.question_text,
      assumption_text: gap.assumption_text ?? deterministic.assumption_text,
    };
  });
}
