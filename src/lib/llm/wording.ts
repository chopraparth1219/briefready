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
  fallbackAssumption: string,
  niche: Niche
): { question_text: string; assumption_text: string } {
  const questions: Record<Niche, Record<string, string>> = {
    web_dev: {
      pages: "Which pages or key sections should be included in the first release?",
      payments: "Will the site need payments or checkout? If so, which provider and flow should it use?",
      timeline: "What launch date are you working toward, and are there any key milestones?",
      budget: "What budget range has been approved for this project?",
      hosting: "Do you have a preferred hosting platform, or should we recommend one?",
      photos: "Will you supply the photos and brand assets, or should we source them?",
      seo: "Do you need search setup or analytics tracking at launch?",
      domain: "Do you already own a domain for the site?",
    },
    design: {
      file_formats: "Which final file types do you need, and should we include editable source files?",
      brand_guidelines: "Do you have brand guidelines, colors, or fonts we should follow?",
      logo: "Should we use an existing logo, or create or update the logo as part of this work?",
      budget: "What budget range has been approved for this design work?",
      timeline: "When do you need the design delivered, and when can you review drafts?",
      revisions_limit: "How many rounds of design revisions should we plan for?",
      assets: "Which photos, icons, or other assets will you provide?",
      moodboard: "Can you share a few visual references that show the style you want?",
      typography: "Do you have required fonts, or should we choose fonts for the project?",
    },
    copywriting: {
      word_count: "How much copy do you need, and which pages or pieces should it cover?",
      research_required: "Should we interview anyone or do research beyond the materials you provide?",
      tone_of_voice: "What tone should the writing use? A sample you like would help.",
      target_audience: "Who should this writing speak to, and what should they do after reading it?",
      budget: "What budget range has been approved for this writing project?",
      timeline: "When do you need the first draft and final copy?",
      seo_keywords: "Do you have target search terms or SEO requirements for the copy?",
      drafts_revisions: "How many drafts and revision rounds should we plan for?",
    },
  };
  const specificQuestion = questions[niche][gap.checklist_item_id] ??
    `What do you need for ${gap.label.toLowerCase()} on this project?`;
  const quote = gap.quote?.trim().slice(0, 180);
  const question_text =
    gap.status === "amber" && quote
      ? `You mentioned “${quote}.” ${specificQuestion}`
      : specificQuestion;

  const cleanAssumption = fallbackAssumption.replace(/\.$/, "");
  const assumption_text = `If we don't hear from you, we will assume ${cleanAssumption}.`;

  return { question_text, assumption_text };
}

/**
 * Step 4: LLM Wording Generation.
 *
 * Uses the client's message and unresolved checklist items to write specific
 * follow-up questions. The deterministic path keeps the app useful without AI.
 */
export async function generateGapWording(
  niche: Niche,
  gaps: GapItem[],
  clientMessage = ""
): Promise<GapItem[]> {
  const checklist = getChecklistForNiche(niche);
  const checklistById = new Map(checklist.map((c) => [c.id, c]));

  const needsWording = gaps.filter((gap) => gap.status !== "confirmed");

  if (needsWording.length === 0) {
    return gaps;
  }

  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  const forceMock = process.env.MOCK_LLM === "1" || !apiKey;

  if (!apiKey && process.env.NODE_ENV === "production" && process.env.MOCK_LLM !== "1") {
    throw new Error("AI is not configured. Add DEEPSEEK_API_KEY to your deployment settings.");
  }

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
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          model: "deepseek-flash",
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'You write plain, concise client intake follow-up questions. Read the client message and ask only about the unresolved project details listed. Refer to what the client actually said, avoid repeating details they already gave, and make every question specific to its topic. Do not invent answers or mark anything as confirmed. For each item, return a short question_text and an assumption_text starting with "If we don\'t hear from you, we will assume ...". Return strict JSON: {"wordings":[{"checklist_item_id":"...","question_text":"...","assumption_text":"..."}]}.',
            },
            {
              role: "user",
              content: JSON.stringify({
                client_message: clientMessage.slice(0, 8000),
                unresolved_items: payload,
              }),
            },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`DeepSeek returned ${response.status}`);
      }

      const data = await response.json();
      const raw = data?.choices?.[0]?.message?.content;
      if (typeof raw !== "string") throw new Error("Missing follow-up questions from DeepSeek");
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
        const deterministic = buildDeterministicWording(gap, fallback, niche);

        return {
          ...gap,
          question_text:
            custom?.question_text?.trim() || deterministic.question_text,
          assumption_text:
            custom?.assumption_text?.trim() || gap.assumption_text || deterministic.assumption_text,
        };
      });
    } catch (err) {
      console.warn("[BriefReady] DeepSeek wording fallback to deterministic:", err);
      if (process.env.NODE_ENV === "production" && process.env.MOCK_LLM !== "1") {
        throw new Error("AI follow-up questions could not be generated. Check DEEPSEEK_API_KEY and try again.");
      }
    }
  }

  return gaps.map((gap) => {
    if (gap.status === "confirmed") return gap;
    const fallback =
      checklistById.get(gap.checklist_item_id)?.fallbackAssumption ??
      "a standard studio baseline";
    const deterministic = buildDeterministicWording(gap, fallback, niche);

    return {
      ...gap,
      question_text: deterministic.question_text,
      assumption_text: gap.assumption_text ?? deterministic.assumption_text,
    };
  });
}
