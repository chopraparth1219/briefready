import webDevChecklist from "@/data/checklists/web_dev.json";
import designChecklist from "@/data/checklists/design.json";
import copywritingChecklist from "@/data/checklists/copywriting.json";
import type { ChecklistItem, Niche } from "./types";

const CHECKLIST_MAP: Record<Niche, ChecklistItem[]> = {
  web_dev: webDevChecklist as ChecklistItem[],
  design: designChecklist as ChecklistItem[],
  copywriting: copywritingChecklist as ChecklistItem[],
};

export const NICHE_LABELS: Record<Niche, string> = {
  web_dev: "Web Development",
  design: "Brand & UI Design",
  copywriting: "Editorial & Copywriting",
};

export function getChecklistForNiche(niche: Niche): ChecklistItem[] {
  return CHECKLIST_MAP[niche] ?? CHECKLIST_MAP.web_dev;
}

export function isValidNiche(value: unknown): value is Niche {
  return value === "web_dev" || value === "design" || value === "copywriting";
}

/**
 * Maps any custom freelancer-defined specialty string (e.g. "Shopify Plus Engineering",
 * "3D Motion & Brand Identity", "Executive B2B Ghostwriting") to the closest
 * deterministic checklist template without restricting what the freelancer enters.
 */
export function inferChecklistTemplate(specialty: string): Niche {
  const s = specialty.toLowerCase();

  if (
    /\b(design|ui|ux|brand|figma|logo|illustration|3d|motion|video|graphic|creative|visual|packaging|identity|art)\b/.test(
      s
    )
  ) {
    return "design";
  }

  if (
    /\b(copy|write|writing|content|editorial|blog|seo|script|ghostwrit|story|newsletter|messaging|naming)\b/.test(
      s
    )
  ) {
    return "copywriting";
  }

  return "web_dev";
}

export function getChecklistForSpecialty(specialty: string): ChecklistItem[] {
  const template = inferChecklistTemplate(specialty);
  return getChecklistForNiche(template);
}

export function formatSpecialtyLabel(
  specialty: string | null | undefined,
  fallbackNiche?: Niche
): string {
  if (specialty && specialty.trim().length > 0) {
    return specialty.trim();
  }
  return fallbackNiche ? NICHE_LABELS[fallbackNiche] : "Custom Studio Specialty";
}
