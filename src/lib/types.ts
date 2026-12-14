export type Niche = "web_dev" | "design" | "copywriting";

export type UserRole = "freelancer" | "client";

export type BriefStatus =
  | "draft"
  | "pending_client"
  | "needs_info"
  | "accepted"
  | "declined"
  | "in_progress"
  | "completed"
  | "locked";

export type GapStatus = "red" | "amber" | "confirmed";

export interface ChecklistItem {
  id: string;
  label: string;
  category: string;
  guessCostHours: number;
  clientPriority?: number;
  aliases: string[];
  fallbackAssumption: string;
}

export interface ExtractedQuoteItem {
  quote: string;
  topic: string;
  clarity?: "confirmed" | "vague";
}

export interface VerifiedQuoteItem {
  id: string;
  quote: string;
  exactQuote: string;
  topic: string;
  status: "confirmed" | "amber";
  verified: boolean;
  startIndex: number | null;
  endIndex: number | null;
  demotionReason?: string;
}

export interface GapItem {
  id: string;
  brief_id: string;
  checklist_item_id: string;
  label: string;
  category: string;
  status: GapStatus;
  quote: string | null;
  guess_cost_hours: number;
  question_text: string | null;
  assumption_text: string | null;
  client_answer: string | null;
  approved_assumption?: boolean;
}

export interface ClientChangeEvent {
  id: string;
  timestamp: string;
  actor_name: string;
  actor_email?: string | null;
  summary: string;
  changed_fields: string[];
}

export interface BriefAnalysisReport {
  niche: Niche;
  specialty: string;
  totalChecklistItems: number;
  confirmedCount: number;
  amberCount: number;
  redCount: number;
  estimatedRiskHours: number;
  verifiedQuotes: VerifiedQuoteItem[];
  gaps: GapItem[];
  llmMode: "deepseek" | "mock";
  analyzedAt: string;
}

export interface BriefRecord {
  id: string;
  title: string;
  freelancer_id: string;
  client_id: string | null;
  client_name?: string | null;
  client_email?: string | null;
  client_notes?: string | null;
  source_text: string;
  project_type: Niche;
  specialty: string;
  status: BriefStatus;
  created_at: string;
  updated_at: string;
  last_client_update_at?: string | null;
  unread_by_freelancer?: boolean;
  client_changes: ClientChangeEvent[];
  gaps: GapItem[];
  verified_quotes: VerifiedQuoteItem[];
  llm_mode: "deepseek" | "mock";
  assigned_freelancer?: FreelancerContact | null;
}

export interface FreelancerContact {
  id: string;
  name: string;
  email: string | null;
  specialty: string;
}

export interface BriefVersion {
  id: string;
  brief_id: string;
  report_json: BriefAnalysisReport;
  locked: boolean;
  created_at: string;
}

export interface BriefMessage {
  id: string;
  brief_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: UserRole;
  client_message_id: string;
  body: string;
  created_at: string;
}

export type ScopeClassification = "in_scope" | "new_scope" | "unclear";
export type ScopeReviewStatus = "pending" | "accepted" | "declined";

export interface ScopeChangeRequest {
  id: string;
  submission_id: string;
  brief_id: string;
  proposed_by: string;
  proposer_name: string;
  proposal_text: string;
  classification: ScopeClassification;
  rationale: string;
  matched_scope_excerpt: string | null;
  impact_questions: string[];
  review_status: ScopeReviewStatus;
  review_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  niche: Niche | null;
  specialty: string | null;
  created_at: string;
}

export interface StoredUserRecord extends UserRecord {
  passwordHash: string;
}

export interface SpecialtySummary {
  specialty: string;
  template: Niche;
  freelancerCount: number;
  freelancers: Array<{
    id: string;
    name: string;
    email: string;
  }>;
}
