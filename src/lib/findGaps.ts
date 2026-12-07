import { getChecklistForNiche } from "./checklists";
import type {
  ChecklistItem,
  GapItem,
  Niche,
  VerifiedQuoteItem,
} from "./types";

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesAlias(text: string, alias: string): boolean {
  const cleanText = text.toLowerCase();
  const cleanAlias = alias.trim().toLowerCase();
  if (!cleanAlias) return false;

  if (cleanAlias === "$" || cleanAlias.startsWith(".")) {
    return cleanText.includes(cleanAlias);
  }

  const pattern = new RegExp(`\\b${escapeRegExp(cleanAlias)}\\b`, "i");
  return pattern.test(cleanText);
}

function findMatchingQuote(
  checklistItem: ChecklistItem,
  quotes: VerifiedQuoteItem[]
): VerifiedQuoteItem | undefined {
  const candidates = [
    checklistItem.id.replace(/_/g, " "),
    checklistItem.label,
    ...checklistItem.aliases,
  ];

  return quotes.find((q) => {
    const combined = `${q.topic} ${q.exactQuote}`;
    return candidates.some((alias) => matchesAlias(combined, alias));
  });
}

/**
 * Step 3: Deterministic Gap Detection.
 *
 * Compares verified quotes against the freelancer's hidden niche checklist.
 * Any checklist item not covered by a confirmed quote becomes a RED gap
 * (or AMBER if only a demoted/vague quote touched the topic).
 * Results are sorted by `guess_cost_hours` descending.
 */
export function findGaps(
  briefId: string,
  niche: Niche,
  verifiedQuotes: VerifiedQuoteItem[],
  existingGaps?: GapItem[]
): GapItem[] {
  const checklist = getChecklistForNiche(niche);
  const confirmedQuotes = verifiedQuotes.filter(
    (q) => q.status === "confirmed" && q.verified
  );
  const amberQuotes = verifiedQuotes.filter((q) => q.status === "amber");

  const existingByItemId = new Map<string, GapItem>(
    (existingGaps ?? []).map((g) => [g.checklist_item_id, g])
  );

  const gaps: GapItem[] = checklist.map((item) => {
    const prior = existingByItemId.get(item.id);
    const confirmedMatch = findMatchingQuote(item, confirmedQuotes);

    if (confirmedMatch) {
      return {
        id: prior?.id ?? `gap-${briefId}-${item.id}`,
        brief_id: briefId,
        checklist_item_id: item.id,
        label: item.label,
        category: item.category,
        status: "confirmed",
        quote: confirmedMatch.exactQuote,
        guess_cost_hours: item.guessCostHours,
        question_text: null,
        assumption_text: null,
        client_answer: prior?.client_answer ?? null,
        approved_assumption: prior?.approved_assumption ?? false,
      };
    }

    // If the client previously explicitly approved the assumption or answered it
    if (prior && prior.status === "confirmed" && (prior.approved_assumption || prior.client_answer)) {
      return {
        ...prior,
        guess_cost_hours: item.guessCostHours,
      };
    }

    const amberMatch = findMatchingQuote(item, amberQuotes);
    if (amberMatch) {
      return {
        id: prior?.id ?? `gap-${briefId}-${item.id}`,
        brief_id: briefId,
        checklist_item_id: item.id,
        label: item.label,
        category: item.category,
        status: "amber",
        quote: amberMatch.exactQuote,
        guess_cost_hours: item.guessCostHours,
        question_text:
          prior?.question_text ??
          `You mentioned "${amberMatch.exactQuote}" regarding ${item.label.toLowerCase()} — could you confirm the exact specifics?`,
        assumption_text:
          prior?.assumption_text ??
          `If we don't hear from you, we will assume ${item.fallbackAssumption}.`,
        client_answer: prior?.client_answer ?? null,
        approved_assumption: false,
      };
    }

    return {
      id: prior?.id ?? `gap-${briefId}-${item.id}`,
      brief_id: briefId,
      checklist_item_id: item.id,
      label: item.label,
      category: item.category,
      status: "red",
      quote: null,
      guess_cost_hours: item.guessCostHours,
      question_text: prior?.question_text ?? null,
      assumption_text: prior?.assumption_text ?? null,
      client_answer: prior?.client_answer ?? null,
      approved_assumption: false,
    };
  });

  // Sort strictly by guess_cost_hours descending
  return gaps.sort((a, b) => b.guess_cost_hours - a.guess_cost_hours);
}
