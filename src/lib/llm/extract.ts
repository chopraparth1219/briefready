import { z } from "zod";
import type { ExtractedQuoteItem } from "../types";

const ExtractionSchema = z.object({
  items: z.array(
    z.object({
      quote: z.string(),
      topic: z.string(),
      clarity: z.enum(["confirmed", "vague"]).optional(),
    })
  ),
});

export interface ExtractResult {
  items: ExtractedQuoteItem[];
  llmMode: "deepseek" | "mock";
}

const TOPIC_HEURISTICS: Array<{
  topic: string;
  pattern: RegExp;
  vaguePattern?: RegExp;
}> = [
  {
    topic: "pages",
    pattern:
      /\b(\d+\s*pages?|landing page|homepage|home page|about page|contact page|pricing page|sitemap|screens?|sections?)\b/i,
  },
  {
    topic: "payments",
    pattern:
      /\b(stripe|paypal|payment|payments|checkout|billing|subscriptions?|e-?commerce|credit card)\b/i,
  },
  {
    topic: "timeline",
    pattern:
      /\b(in \d+\s*(?:days?|weeks?|months?)|by [a-z]+day|by \w+\s+\d{1,2}|next week|next month|launch\s+(?:soon|asap|quickly|in \d+ \w+)|deadline|timeline)\b/i,
    vaguePattern: /\b(asap|soon|soonish|quickly|whenever|later|next month|tbd)\b/i,
  },
  {
    topic: "budget",
    pattern:
      /(\$\s*[\d,]+(?:\.\d{1,2})?(?:k)?|\d+k\s*budget|budget\s*(?:is|of|around)?\s*[\$\d,a-z\s]{1,20}|pricing|fixed fee|affordable|low budget)/i,
    vaguePattern: /\b(flexible|affordable|reasonable|ballpark|tbd|not sure|figure)\b/i,
  },
  {
    topic: "hosting",
    pattern: /\b(vercel|netlify|aws|cloudflare|webflow|shopify|wordpress|hosting|host)\b/i,
  },
  {
    topic: "domain",
    pattern: /\b([a-z0-9-]+\.(?:com|io|co|ai|org|net)|domain|dns|godaddy|namecheap)\b/i,
  },
  {
    topic: "photos",
    pattern: /\b(photos?|photography|headshots?|imagery|stock images|video assets?)\b/i,
  },
  {
    topic: "seo",
    pattern: /\b(seo|google analytics|ga4|meta tags?|search engine|keywords?|organic traffic)\b/i,
  },
  {
    topic: "file_formats",
    pattern: /\b(figma|adobe|illustrator|photoshop|indesign|sketch|svg|vector|source files?)\b/i,
  },
  {
    topic: "brand_guidelines",
    pattern:
      /\b(brand guidelines?|style guide|color palette|brand colors?|visual identity|brand book)\b/i,
  },
  {
    topic: "logo",
    pattern: /\b(logo|wordmark|monogram|logomark|emblem)\b/i,
  },
  {
    topic: "revisions_limit",
    pattern: /\b(\d+\s*rounds?|revisions?|iterations?|feedback rounds?)\b/i,
  },
  {
    topic: "moodboard",
    pattern:
      /\b(moodboard|pinterest|behance|dribbble|inspiration|make it pop|clean and modern|luxury aesthetic)\b/i,
    vaguePattern: /\b(make it pop|clean and modern|something cool|sleek vibe|nice look)\b/i,
  },
  {
    topic: "typography",
    pattern: /\b(typography|fonts?|typeface|serif|sans-serif)\b/i,
  },
  {
    topic: "word_count",
    pattern: /\b(\d[\d,]*\s*words?|word count|\d+\s*(?:articles?|blog posts?|emails?))\b/i,
  },
  {
    topic: "tone_of_voice",
    pattern:
      /\b(tone of voice|brand voice|conversational tone|editorial tone|formal tone|luxury tone)\b/i,
  },
  {
    topic: "target_audience",
    pattern: /\b(target audience|b2b|b2c|founders?|executives?|enterprise buyers?|customers?)\b/i,
  },
  {
    topic: "research_required",
    pattern: /\b(interviews?|sme|whitepaper|case study|competitor research|deep research)\b/i,
  },
  {
    topic: "drafts_revisions",
    pattern: /\b(\d+\s*drafts?|outline|proofreading|line edits?)\b/i,
  },
];

function mockExtractQuotes(sourceText: string): ExtractedQuoteItem[] {
  const clauses = sourceText
    .split(/(?<=[.!?\n;])\s+/)
    .map((c) => c.trim())
    .filter((c) => c.length > 0);

  const items: ExtractedQuoteItem[] = [];
  const usedQuotes = new Set<string>();

  for (const clause of clauses) {
    for (const rule of TOPIC_HEURISTICS) {
      const match = clause.match(rule.pattern);
      if (!match) continue;

      const matchedFragment = clause.length <= 140 ? clause : match[0];
      const key = `${rule.topic}:${matchedFragment.toLowerCase()}`;
      if (usedQuotes.has(key)) continue;
      usedQuotes.add(key);

      const isVague =
        rule.vaguePattern !== undefined && rule.vaguePattern.test(matchedFragment);

      items.push({
        quote: matchedFragment,
        topic: rule.topic,
        clarity: isVague ? "vague" : "confirmed",
      });
    }
  }

  return items;
}

/**
 * Step 1: LLM Verbatim Quote Extraction.
 *
 * The AI receives ONLY the client's raw message (never the hidden checklist)
 * and must extract exact substrings + short topic labels in JSON mode.
 */
export async function extractQuotes(sourceText: string): Promise<ExtractResult> {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  const forceMock = process.env.MOCK_LLM === "1";

  if (!forceMock && !apiKey) {
    throw new Error("AI analysis is unavailable. Add DEEPSEEK_API_KEY and retry; your saved draft is unchanged.");
  }

  if (forceMock) {
    return {
      items: mockExtractQuotes(sourceText),
      llmMode: "mock",
    };
  }

  try {
    const response = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        model: "deepseek-flash",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'You are a strict verbatim quote extractor. Extract ONLY exact substrings that literally appear in the client message, paired with a short topic label. For website requests, recognize topics such as "project_goal", "target_users", "core_features", "accounts", "design_style", and "pages", as well as "payments", "budget", "timeline", "hosting", and "domain". A statement like "I need a website" is not enough to confirm its purpose, audience, features, or design. Do not infer that a feature exists just because it is common. Never paraphrase or invent text. If a statement is vague or non-committal, set clarity to "vague"; otherwise set clarity to "confirmed". Return strict JSON: {"items":[{"quote":"exact substring","topic":"...","clarity":"confirmed"|"vague"}]}.',
          },
          {
            role: "user",
            content: sourceText,
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`DeepSeek API returned ${response.status}`);
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content;
    if (typeof rawContent !== "string") {
      throw new Error("Missing JSON content from DeepSeek");
    }

    const parsed = ExtractionSchema.parse(JSON.parse(rawContent));
    return {
      items: parsed.items,
      llmMode: "deepseek",
    };
  } catch (err) {
    console.warn("[BriefReady] DeepSeek extract fallback to mock:", err);
    throw new Error("AI analysis could not be completed. Your saved draft is unchanged; please retry.");
  }
}
