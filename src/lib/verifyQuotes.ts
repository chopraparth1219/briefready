import type { ExtractedQuoteItem, VerifiedQuoteItem } from "./types";

const VAGUE_HEDGE_PATTERN =
  /\b(tbd|asap|soonish|maybe|not sure|figure it out|we'll see|we will see|open to ideas|make it pop|something cool|whatever works|flexible|ish|roughly|ballpark|later)\b/i;

const CONCRETE_SIGNAL_PATTERN =
  /(\$\s*\d+|\d+\s*(usd|eur|gbp|pages?|screens?|weeks?|days?|months?|hours?|words?|articles?|rounds?|revisions?)|figma|adobe|illustrator|photoshop|stripe|vercel|shopify|wordpress|webflow|ga4)/i;

interface NormalizedMapping {
  normalized: string;
  origIndices: number[];
}

function buildNormalizedSource(sourceText: string): NormalizedMapping {
  const chars: string[] = [];
  const origIndices: number[] = [];
  let inWhitespace = false;

  for (let i = 0; i < sourceText.length; i++) {
    const ch = sourceText[i];
    if (/\s/.test(ch)) {
      if (chars.length > 0 && !inWhitespace) {
        chars.push(" ");
        origIndices.push(i);
        inWhitespace = true;
      }
    } else {
      chars.push(ch);
      origIndices.push(i);
      inWhitespace = false;
    }
  }

  if (chars.length > 0 && chars[chars.length - 1] === " ") {
    chars.pop();
    origIndices.pop();
  }

  return {
    normalized: chars.join(""),
    origIndices,
  };
}

function findVerbatimSpan(
  sourceText: string,
  mapping: NormalizedMapping,
  quote: string
): { exactQuote: string; startIndex: number; endIndex: number } | null {
  const normQuote = quote.trim().replace(/\s+/g, " ");
  if (normQuote.length < 2) {
    return null;
  }

  const normSourceLower = mapping.normalized.toLowerCase();
  const normQuoteLower = normQuote.toLowerCase();

  const matchIdx = normSourceLower.indexOf(normQuoteLower);
  if (matchIdx === -1) {
    return null;
  }

  const startIndex = mapping.origIndices[matchIdx];
  const lastNormIdx = matchIdx + normQuote.length - 1;
  const endIndex = mapping.origIndices[lastNormIdx] + 1;
  const exactQuote = sourceText.slice(startIndex, endIndex);

  return { exactQuote, startIndex, endIndex };
}

/**
 * Step 2: Deterministic Anti-Hallucination Quote Verification.
 *
 * Checks whether every LLM-extracted quote exists verbatim (case- and
 * whitespace-normalized) inside `sourceText`. Any quote that cannot be
 * verified verbatim is unconditionally DEMOTED to "amber" (never "confirmed").
 */
export function verifyQuotes(
  sourceText: string,
  extractedItems: ExtractedQuoteItem[]
): VerifiedQuoteItem[] {
  const mapping = buildNormalizedSource(sourceText);
  const seenSpans = new Set<string>();
  const verified: VerifiedQuoteItem[] = [];

  extractedItems.forEach((item, index) => {
    const rawQuote = (item.quote ?? "").trim();
    const topic = (item.topic ?? "general").trim();
    const span = findVerbatimSpan(sourceText, mapping, rawQuote);

    if (!span) {
      verified.push({
        id: `vq-${index}-${Date.now()}`,
        quote: rawQuote,
        exactQuote: rawQuote,
        topic,
        status: "amber",
        verified: false,
        startIndex: null,
        endIndex: null,
        demotionReason:
          "Quote not found verbatim in client message — auto-demoted to Amber.",
      });
      return;
    }

    const spanKey = `${span.startIndex}:${span.endIndex}:${topic.toLowerCase()}`;
    if (seenSpans.has(spanKey)) {
      return;
    }
    seenSpans.add(spanKey);

    const isVagueByLLM = item.clarity === "vague";
    const isHedgeOnly =
      VAGUE_HEDGE_PATTERN.test(span.exactQuote) &&
      !CONCRETE_SIGNAL_PATTERN.test(span.exactQuote);

    if (isVagueByLLM || isHedgeOnly) {
      verified.push({
        id: `vq-${index}-${span.startIndex}`,
        quote: span.exactQuote,
        exactQuote: span.exactQuote,
        topic,
        status: "amber",
        verified: true,
        startIndex: span.startIndex,
        endIndex: span.endIndex,
        demotionReason: isVagueByLLM
          ? "Client statement is ambiguous — flagged Amber for confirmation."
          : "Contains non-committal phrasing — flagged Amber for confirmation.",
      });
      return;
    }

    verified.push({
      id: `vq-${index}-${span.startIndex}`,
      quote: span.exactQuote,
      exactQuote: span.exactQuote,
      topic,
      status: "confirmed",
      verified: true,
      startIndex: span.startIndex,
      endIndex: span.endIndex,
    });
  });

  return verified;
}
