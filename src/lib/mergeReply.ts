import { extractQuotes } from "./llm/extract";
import { generateGapWording } from "./llm/wording";
import { verifyQuotes } from "./verifyQuotes";
import { findGaps } from "./findGaps";
import type {
  BriefRecord,
  ClientChangeEvent,
  GapItem,
  Niche,
  VerifiedQuoteItem,
} from "./types";

export interface PipelineOutput {
  verifiedQuotes: VerifiedQuoteItem[];
  gaps: GapItem[];
  llmMode: "deepseek" | "mock";
}

/**
 * Runs Steps 1–4 of the BriefReady Anti-Hallucination Pipeline.
 */
export async function runAnalysisPipeline(
  briefId: string,
  niche: Niche,
  sourceText: string,
  existingGaps?: GapItem[]
): Promise<PipelineOutput> {
  const { items: extracted, llmMode } = await extractQuotes(sourceText);
  const verifiedQuotes = verifyQuotes(sourceText, extracted);
  const rawGaps = findGaps(briefId, niche, verifiedQuotes, existingGaps);
  const gaps = await generateGapWording(niche, rawGaps, sourceText);

  return {
    verifiedQuotes,
    gaps,
    llmMode,
  };
}

export interface ClientGapReplyInput {
  gapId?: string;
  checklistItemId?: string;
  answer?: string;
  approveAssumption?: boolean;
}

/**
 * Step 5: Merge Client Reply & Client Data Edits.
 *
 * Appends or updates client replies, supports editing previously confirmed
 * answers, records a structured change audit entry for the Freelancer Dashboard,
 * and re-runs Steps 1–3 on the updated source text.
 */
export async function mergeReply(
  brief: BriefRecord,
  options: {
    freeformReply?: string;
    gapReplies?: ClientGapReplyInput[];
    clientName?: string;
    clientEmail?: string;
    clientNotes?: string;
    actorName?: string;
    actorEmail?: string;
  }
): Promise<{
  updatedSourceText: string;
  gaps: GapItem[];
  verifiedQuotes: VerifiedQuoteItem[];
  llmMode: "deepseek" | "mock";
  changeEvent: ClientChangeEvent | null;
}> {
  const replyLines: string[] = [];
  const changedFields: string[] = [];

  if (
    options.clientName !== undefined &&
    options.clientName.trim() !== (brief.client_name ?? "").trim()
  ) {
    changedFields.push("Client Name");
  }

  if (
    options.clientEmail !== undefined &&
    options.clientEmail.trim() !== (brief.client_email ?? "").trim()
  ) {
    changedFields.push("Client Email");
  }

  if (
    options.clientNotes !== undefined &&
    options.clientNotes.trim() !== (brief.client_notes ?? "").trim()
  ) {
    changedFields.push("Client Project Notes");
    if (options.clientNotes.trim()) {
      replyLines.push(`Client Notes: ${options.clientNotes.trim()}`);
    }
  }

  if (options.freeformReply?.trim()) {
    replyLines.push(options.freeformReply.trim());
    changedFields.push("Additional Reply");
  }

  const gapReplyMap = new Map<string, ClientGapReplyInput>();
  for (const item of options.gapReplies ?? []) {
    const key = item.gapId || item.checklistItemId || "";
    if (key) gapReplyMap.set(key, item);

    const targetGap = brief.gaps.find(
      (g) => g.id === item.gapId || g.checklist_item_id === item.checklistItemId
    );
    if (!targetGap) continue;

    if (
      item.answer?.trim() &&
      item.answer.trim() !== (targetGap.client_answer ?? "").trim()
    ) {
      replyLines.push(`${targetGap.label}: ${item.answer.trim()}`);
      changedFields.push(targetGap.label);
    } else if (
      item.approveAssumption &&
      !targetGap.approved_assumption &&
      targetGap.assumption_text
    ) {
      replyLines.push(
        `Approved assumption for ${targetGap.label}: ${targetGap.assumption_text}`
      );
      changedFields.push(`${targetGap.label} (Approved Assumption)`);
    }
  }

  const separator = replyLines.length > 0 ? "\n\n--- Client Update ---\n" : "";
  const updatedSourceText =
    replyLines.length > 0
      ? `${brief.source_text.trim()}${separator}${replyLines.join("\n")}`
      : brief.source_text;

  const preUpdatedGaps: GapItem[] = brief.gaps.map((gap) => {
    const reply =
      gapReplyMap.get(gap.id) ?? gapReplyMap.get(gap.checklist_item_id);
    if (!reply) return gap;

    if (reply.answer?.trim()) {
      return {
        ...gap,
        status: "confirmed",
        approved_assumption: false,
        client_answer: reply.answer.trim(),
        quote: reply.answer.trim(),
      };
    }

    if (reply.approveAssumption) {
      return {
        ...gap,
        status: "confirmed",
        approved_assumption: true,
        client_answer:
          gap.assumption_text || "Assumption approved by client.",
        quote:
          gap.assumption_text ?? `Approved assumption for ${gap.label}`,
      };
    }

    return gap;
  });

  const { items: extracted, llmMode } = await extractQuotes(updatedSourceText);
  const verifiedQuotes = verifyQuotes(updatedSourceText, extracted);
  const mergedGapsRaw = findGaps(
    brief.id,
    brief.project_type,
    verifiedQuotes,
    preUpdatedGaps
  );
  const gaps = await generateGapWording(
    brief.project_type,
    mergedGapsRaw,
    updatedSourceText
  );

  const uniqueFields = Array.from(new Set(changedFields));
  const actorName =
    options.actorName?.trim() ||
    options.clientName?.trim() ||
    brief.client_name?.trim() ||
    "Client";

  const changeEvent: ClientChangeEvent | null =
    uniqueFields.length > 0
      ? {
          id: `chg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toISOString(),
          actor_name: actorName,
          actor_email: options.actorEmail ?? brief.client_email ?? null,
          summary: `${actorName} updated ${uniqueFields.join(", ")}`,
          changed_fields: uniqueFields,
        }
      : null;

  return {
    updatedSourceText,
    gaps,
    verifiedQuotes,
    llmMode,
    changeEvent,
  };
}
