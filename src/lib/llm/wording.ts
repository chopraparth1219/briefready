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
  const forceMock = process.env.MOCK_LLM === "1";

  if (!forceMock && !apiKey) {
    throw new Error("AI questions are unavailable. Add DEEPSEEK_API_KEY and retry; your saved draft is unchanged.");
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
                'You are BriefReady\'s project intake analyst. Read the client\'s full message and the unresolved checklist items. For every listed item, write a concise question that is specific to THIS brief, refers to relevant client context where possible, and does not repeat a detail already clearly supplied. If a phrase is vague, quote or refer to that phrase. Write a practical, clearly labelled default assumption for the client to approve or correct. Never invent facts or imply that a missing detail was confirmed. Questions must be distinct from one another and must not use generic template wording. Return exactly one result for every checklist_item_id, no other IDs, as strict JSON: {"wordings":[{"checklist_item_id":"...","question_text":"...","assumption_text":"..."}]}.',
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
      const expectedIds = needsWording.map((gap) => gap.checklist_item_id).sort();
      const actualIds = parsed.wordings.map((wording) => wording.checklist_item_id).sort();
      const distinctQuestions = new Set(
        parsed.wordings.map((wording) => wording.question_text.trim().toLowerCase())
      );
      if (
        expectedIds.length !== actualIds.length ||
        expectedIds.some((id, index) => id !== actualIds[index]) ||
        distinctQuestions.size !== parsed.wordings.length ||
        parsed.wordings.some(
          (wording) =>
            wording.question_text.trim().length < 16 ||
            wording.assumption_text.trim().length < 20
        )
      ) {
        throw new Error("AI returned incomplete, repeated, or too-short question wording.");
      }
      const wordingMap = new Map(
        parsed.wordings.map((w) => [w.checklist_item_id, w])
      );

      return gaps.map((gap) => {
        if (gap.status === "confirmed") return gap;
        const custom = wordingMap.get(gap.checklist_item_id);
        return {
          ...gap,
          question_text: custom!.question_text.trim(),
          assumption_text: custom!.assumption_text.trim(),
        };
      });
    } catch (err) {
      console.warn("[BriefReady] DeepSeek question generation failed:", err);
      throw new Error("AI questions could not be generated. Your saved request is unchanged; please retry.");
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
