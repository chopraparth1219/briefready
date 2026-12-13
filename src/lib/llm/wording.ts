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
      project_goal: "What are you hoping to build: an online shop, booking website, portfolio, business website, or something else? In a sentence or two, what should it help people do?",
      target_users: "Who do you most want this website to reach? For example, new customers, existing members, or another group.",
      core_features: "What should visitors be able to do on the site? For example, learn about a service, book, buy, or send a message.",
      accounts: "Should visitors just browse, or should some people sign in? What should signed-in people be able to do?",
      design_style: "How would you like the site to look and feel? You can describe it in everyday words or share a website you like.",
      pages: "Which pages or key sections should be included in the first release?",
      payments: "Will people need to pay through the website, or is it mainly for information and enquiries? You do not need to choose a payment company.",
      timeline: "When would you ideally like the website ready? An approximate date is fine, or you can say you have not decided.",
      budget: "Do you have a spending range for this project, or would you like the freelancer to suggest options?",
      hosting: "Does this need to work with a website or service you already use? If you are unsure, the freelancer can recommend an option.",
      photos: "Do you already have a logo, photos, or written content you want included? It is okay if some materials are not ready.",
      seo: "Do you want people to be able to find the website through Google? If you are unsure, the freelancer can recommend a basic setup.",
      domain: "Do you already have a website address, like example.com? If not, the freelancer can help you decide later.",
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
  const clientFriendlyAssumptions: Partial<Record<Niche, Record<string, string>>> = {
    web_dev: {
      project_goal: "we will shape the first version around one clear goal and refine the details with you",
      target_users: "we will focus on the main audience described in your request",
      core_features: "we will focus on the most important action visitors need to take and leave extra features for later",
      accounts: "visitors can browse without creating an account unless sign-in is clearly needed",
      design_style: "the freelancer will suggest a polished style that fits your business",
      pages: "we will suggest a simple set of pages based on the main goal of your website",
      payments: "visitors will not pay through the website in the first version",
      timeline: "the freelancer will suggest a schedule after the website details are clear",
      budget: "the freelancer will suggest project options after the main features are agreed",
      hosting: "the freelancer will recommend a simple way to run the website",
      photos: "we will use the logo, photos, and text you already have and list anything still needed",
      seo: "the website will include basic details that help search engines understand its pages",
      domain: "choosing a website address can wait until the site plan is agreed",
    },
  };
  const specificQuestion = questions[niche][gap.checklist_item_id] ??
    `What would you like for ${gap.label.toLowerCase()}? If you are unsure, the freelancer can recommend an option.`;
  const quote = gap.quote?.trim().slice(0, 180);
  const question_text =
    gap.status === "amber" && quote
      ? `You mentioned “${quote}.” ${specificQuestion}`
      : specificQuestion;

  const cleanAssumption =
    clientFriendlyAssumptions[niche]?.[gap.checklist_item_id] ??
    fallbackAssumption.replace(/\.$/, "");
  const assumption_text = `Suggested starting point: ${cleanAssumption}. You can change this if you prefer.`;

  return { question_text, assumption_text };
}

/**
 * Step 4: LLM Wording Generation.
 *
 * Uses the client's message and unresolved checklist items to write specific,
 * client-friendly questions. Product scope is prioritized ahead of technical setup.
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
              `You are BriefReady's client-friendly website intake specialist. First understand the client's idea from their full message: what kind of website they want to build, who it is for, what visitors should be able to do, whether anyone needs to sign in, and the desired look and feel. Ask these product and user-experience questions before pages, payments, deadlines, budgets, website addresses, or platform setup. Use the supplied checklist order as the priority order. For every unresolved checklist item, write one short, plain-language question specific to THIS brief; do not repeat facts already provided. Use examples from the client's message where helpful. For project_goal, ask what kind of site they want (for example, an online shop, booking site, portfolio, or business website) and what it should help people do. For core_features, ask what a visitor should be able to do. For accounts, explain sign-in as people creating a private account and logging in. For design_style, ask for the look and feel or a website they like. Do not assume a client knows technical terms. Do not ask them to choose a hosting vendor, framework, DNS settings, payment provider, or other implementation detail. Ask about the outcome they need instead; say the freelancer can recommend the technical choice. For deadlines and budgets, make it okay to say they have not decided. For the website address, only ask whether they already have one and explain it can be handled later. Write the assumption as a friendly suggested starting point, not a decision made on the client's behalf. Never invent facts or imply a missing detail is confirmed. Questions must be distinct and use everyday words. Return exactly one result for every checklist_item_id, no other IDs, as strict JSON: {"wordings":[{"checklist_item_id":"...","question_text":"...","assumption_text":"..."}]}.`,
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

      const worded = gaps.map((gap) => {
        if (gap.status === "confirmed") return gap;
        const custom = wordingMap.get(gap.checklist_item_id);
        return {
          ...gap,
          question_text: custom!.question_text.trim(),
          assumption_text: custom!.assumption_text.trim(),
        };
      });
      const priority = new Map(needsWording.map((gap, index) => [gap.checklist_item_id, index]));
      return worded.sort((a, b) =>
        (a.status === "confirmed" ? Number.MAX_SAFE_INTEGER : priority.get(a.checklist_item_id) ?? Number.MAX_SAFE_INTEGER) -
        (b.status === "confirmed" ? Number.MAX_SAFE_INTEGER : priority.get(b.checklist_item_id) ?? Number.MAX_SAFE_INTEGER)
      );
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
