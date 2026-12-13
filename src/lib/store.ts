import fs from "fs";
import path from "path";
import crypto from "crypto";
import { getSupabaseServerClient } from "./supabase/server";
import { runAnalysisPipeline } from "./mergeReply";
import { inferChecklistTemplate, sortGapsForClient } from "./checklists";
import { hashPassword, sanitizeUser } from "./server-auth";
import type {
  BriefRecord,
  BriefMessage,
  BriefStatus,
  BriefVersion,
  GapItem,
  Niche,
  SpecialtySummary,
  StoredUserRecord,
  UserRecord,
  UserRole,
  VerifiedQuoteItem,
  ScopeChangeRequest,
  ScopeReviewStatus,
} from "./types";

interface LocalDatabase {
  users: StoredUserRecord[];
  briefs: BriefRecord[];
  versions: BriefVersion[];
  messages: BriefMessage[];
  scopeChanges: ScopeChangeRequest[];
}

export interface BriefChangeNotification {
  type: "brief_created" | "brief_updated" | "brief_locked";
  briefId: string;
  title: string;
  timestamp: string;
  summary?: string;
}

type EventListener = (event: BriefChangeNotification) => void;

function mapStoredUser(row: Record<string, unknown>): StoredUserRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.full_name ?? row.name ?? ""),
    role: row.role as UserRole,
    niche: (row.niche as Niche | null) ?? null,
    specialty: (row.specialty as string | null) ?? null,
    passwordHash: String(row.password_hash ?? row.passwordHash ?? ""),
    email_verified_at: (row.email_verified_at as string | null) ?? null,
    email_verification_token_hash: (row.email_verification_token_hash as string | null) ?? null,
    email_verification_expires_at: (row.email_verification_expires_at as string | null) ?? null,
    created_at: String(row.created_at),
  };
}

function mapBriefRow(
  row: Record<string, unknown>,
  gaps: GapItem[] = []
): BriefRecord {
  const createdAt = String(row.created_at);
  return {
    id: String(row.id),
    title: String(row.title ?? "Client request"),
    freelancer_id: String(row.freelancer_id),
    client_id: (row.client_id as string | null) ?? null,
    client_name: (row.client_name as string | null) ?? null,
    client_email: (row.client_email as string | null) ?? null,
    client_notes: (row.client_notes as string | null) ?? null,
    source_text: String(row.source_text ?? ""),
    project_type: row.project_type as Niche,
    specialty: String(row.specialty ?? row.project_type),
    status: row.status as BriefStatus,
    created_at: createdAt,
    updated_at: String(row.updated_at ?? createdAt),
    last_client_update_at: (row.last_client_update_at as string | null) ?? null,
    unread_by_freelancer: Boolean(row.unread_by_freelancer),
    client_changes: (row.client_changes as BriefRecord["client_changes"]) ?? [],
    verified_quotes: (row.verified_quotes as VerifiedQuoteItem[]) ?? [],
    llm_mode: (row.llm_mode as "deepseek" | "mock") ?? "mock",
    gaps,
  };
}

const LOCAL_DB_PATH = path.join(process.cwd(), ".briefready-local-db.json");

declare global {
  var __briefreadyStore: LocalDatabase | undefined;
  var __briefreadyListeners: Set<EventListener> | undefined;
}

function getListeners(): Set<EventListener> {
  if (!globalThis.__briefreadyListeners) {
    globalThis.__briefreadyListeners = new Set();
  }
  return globalThis.__briefreadyListeners;
}

export function subscribeBriefEvents(listener: EventListener): () => void {
  const listeners = getListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitBriefEvent(event: BriefChangeNotification): void {
  for (const listener of getListeners()) {
    try {
      listener(event);
    } catch {
      // ignore closed stream listeners
    }
  }
}

function createSeedUsers(): StoredUserRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: "demo-freelancer-01",
      email: "atelier@briefready.studio",
      name: "Julian Vance",
      role: "freelancer",
      niche: "design",
      specialty: "Brand Identity & Editorial Design",
      passwordHash: hashPassword("BriefReady!2026"),
      email_verified_at: now,
      created_at: now,
    },
    {
      id: "demo-freelancer-02",
      email: "marcus.dev@briefready.studio",
      name: "Marcus Thorne",
      role: "freelancer",
      niche: "web_dev",
      specialty: "Full-Stack Next.js & Commerce Architecture",
      passwordHash: hashPassword("BriefReady!2026"),
      email_verified_at: now,
      created_at: now,
    },
    {
      id: "demo-freelancer-03",
      email: "claire.copy@briefready.studio",
      name: "Claire Moreau",
      role: "freelancer",
      niche: "copywriting",
      specialty: "Executive Brand & Conversion Copywriting",
      passwordHash: hashPassword("BriefReady!2026"),
      email_verified_at: now,
      created_at: now,
    },
    {
      id: "demo-client-01",
      email: "elena@aurelia.com",
      name: "Elena Vance",
      role: "client",
      niche: null,
      specialty: null,
      passwordHash: hashPassword("Client!2026"),
      email_verified_at: now,
      created_at: now,
    },
  ];
}

function createSeedBriefs(): BriefRecord[] {
  const now = new Date().toISOString();
  const sampleDesignSource =
    "Hi studio team — we are launching Aurelia Atelier next month and need a visual refresh. We already have a primary logo wordmark and want deliverables in Figma so our engineers can inspect spacing. Thinking something sleek and editorial. Let us know what you need to kick off.";

  const sampleWebSource =
    "Hey! We need a 5 page marketing website on Vercel with Stripe checkout for our boutique wine club. Domain is aureliawine.com. Timeline is 4 weeks and budget is $6,500.";

  return [
    {
      id: "demo-design-01",
      title: "Aurelia Atelier — Visual Identity Refresh",
      freelancer_id: "demo-freelancer-01",
      client_id: "demo-client-01",
      client_name: "Elena Vance",
      client_email: "elena@aurelia.com",
      client_notes: "Prefer high-contrast editorial serif aesthetics.",
      source_text: sampleDesignSource,
      project_type: "design",
      specialty: "Brand Identity & Editorial Design",
      status: "pending_client",
      created_at: now,
      updated_at: now,
      last_client_update_at: null,
      unread_by_freelancer: false,
      client_changes: [],
      llm_mode: "mock",
      verified_quotes: [
        {
          id: "vq-seed-d1",
          quote: "deliverables in Figma",
          exactQuote: "deliverables in Figma",
          topic: "file_formats",
          status: "confirmed",
          verified: true,
          startIndex: sampleDesignSource.indexOf("deliverables in Figma"),
          endIndex:
            sampleDesignSource.indexOf("deliverables in Figma") +
            "deliverables in Figma".length,
        },
        {
          id: "vq-seed-d2",
          quote: "primary logo wordmark",
          exactQuote: "primary logo wordmark",
          topic: "logo",
          status: "confirmed",
          verified: true,
          startIndex: sampleDesignSource.indexOf("primary logo wordmark"),
          endIndex:
            sampleDesignSource.indexOf("primary logo wordmark") +
            "primary logo wordmark".length,
        },
        {
          id: "vq-seed-d3",
          quote: "next month",
          exactQuote: "next month",
          topic: "timeline",
          status: "amber",
          verified: true,
          startIndex: sampleDesignSource.indexOf("next month"),
          endIndex:
            sampleDesignSource.indexOf("next month") + "next month".length,
          demotionReason:
            "Contains non-committal phrasing — flagged Amber for confirmation.",
        },
      ],
      gaps: [
        {
          id: "gap-demo-design-01-file_formats",
          brief_id: "demo-design-01",
          checklist_item_id: "file_formats",
          label: "Deliverable File Formats (Figma / Adobe)",
          category: "Deliverables",
          status: "confirmed",
          quote: "deliverables in Figma",
          guess_cost_hours: 12,
          question_text: null,
          assumption_text: null,
          client_answer: null,
          approved_assumption: false,
        },
        {
          id: "gap-demo-design-01-brand_guidelines",
          brief_id: "demo-design-01",
          checklist_item_id: "brand_guidelines",
          label: "Existing Brand Guidelines & Palette",
          category: "Identity",
          status: "red",
          quote: null,
          guess_cost_hours: 10,
          question_text:
            "Could you confirm whether existing brand guidelines or color codes exist?",
          assumption_text:
            "If we don't hear from you, we will assume we are establishing a fresh luxury palette and micro-style guide from scratch.",
          client_answer: null,
          approved_assumption: false,
        },
        {
          id: "gap-demo-design-01-logo",
          brief_id: "demo-design-01",
          checklist_item_id: "logo",
          label: "Logo System & Marks",
          category: "Identity",
          status: "confirmed",
          quote: "primary logo wordmark",
          guess_cost_hours: 10,
          question_text: null,
          assumption_text: null,
          client_answer: null,
          approved_assumption: false,
        },
        {
          id: "gap-demo-design-01-budget",
          brief_id: "demo-design-01",
          checklist_item_id: "budget",
          label: "Design Budget Envelope",
          category: "Commercials",
          status: "red",
          quote: null,
          guess_cost_hours: 9,
          question_text: "What is your approved budget envelope for this phase?",
          assumption_text:
            "If we don't hear from you, we will assume a fixed design package billed 50% deposit upon kickoff and 50% before final source handoff.",
          client_answer: null,
          approved_assumption: false,
        },
        {
          id: "gap-demo-design-01-timeline",
          brief_id: "demo-design-01",
          checklist_item_id: "timeline",
          label: "Delivery Timeline & Review Dates",
          category: "Schedule",
          status: "amber",
          quote: "next month",
          guess_cost_hours: 8,
          question_text:
            'You mentioned "next month" — do you have an exact target launch date?',
          assumption_text:
            "If we don't hear from you, we will assume a 3-week creative cycle with 48-hour client feedback turnarounds.",
          client_answer: null,
          approved_assumption: false,
        },
        {
          id: "gap-demo-design-01-revisions_limit",
          brief_id: "demo-design-01",
          checklist_item_id: "revisions_limit",
          label: "Included Revision Rounds",
          category: "Governance",
          status: "red",
          quote: null,
          guess_cost_hours: 7,
          question_text:
            "How many consolidated revision rounds do your stakeholders expect?",
          assumption_text:
            "If we don't hear from you, we will assume two structured rounds of consolidated revisions per milestone.",
          client_answer: null,
          approved_assumption: false,
        },
      ],
    },
    {
      id: "demo-web-01",
      title: "Aurelia Wine Club — Flagship Commerce Build",
      freelancer_id: "demo-freelancer-02",
      client_id: "demo-client-01",
      client_name: "Marcus Sterling",
      client_email: "marcus@aureliawine.com",
      client_notes: null,
      source_text: sampleWebSource,
      project_type: "web_dev",
      specialty: "Full-Stack Next.js & Commerce Architecture",
      status: "pending_client",
      created_at: now,
      updated_at: now,
      last_client_update_at: null,
      unread_by_freelancer: false,
      client_changes: [],
      llm_mode: "mock",
      verified_quotes: [
        {
          id: "vq-seed-w1",
          quote: "5 page marketing website on Vercel with Stripe checkout",
          exactQuote: "5 page marketing website on Vercel with Stripe checkout",
          topic: "pages payments hosting",
          status: "confirmed",
          verified: true,
          startIndex: sampleWebSource.indexOf("5 page"),
          endIndex:
            sampleWebSource.indexOf("Stripe checkout") +
            "Stripe checkout".length,
        },
      ],
      gaps: [
        {
          id: "gap-demo-web-01-pages",
          brief_id: "demo-web-01",
          checklist_item_id: "pages",
          label: "Pages & Information Architecture",
          category: "Scope",
          status: "confirmed",
          quote: "5 page marketing website",
          guess_cost_hours: 14,
          question_text: null,
          assumption_text: null,
          client_answer: null,
          approved_assumption: false,
        },
        {
          id: "gap-demo-web-01-payments",
          brief_id: "demo-web-01",
          checklist_item_id: "payments",
          label: "Payments & Checkout Integration",
          category: "Commerce",
          status: "confirmed",
          quote: "Stripe checkout",
          guess_cost_hours: 12,
          question_text: null,
          assumption_text: null,
          client_answer: null,
          approved_assumption: false,
        },
        {
          id: "gap-demo-web-01-timeline",
          brief_id: "demo-web-01",
          checklist_item_id: "timeline",
          label: "Launch Timeline & Milestones",
          category: "Schedule",
          status: "confirmed",
          quote: "Timeline is 4 weeks",
          guess_cost_hours: 10,
          question_text: null,
          assumption_text: null,
          client_answer: null,
          approved_assumption: false,
        },
        {
          id: "gap-demo-web-01-budget",
          brief_id: "demo-web-01",
          checklist_item_id: "budget",
          label: "Approved Budget Envelope",
          category: "Commercials",
          status: "confirmed",
          quote: "budget is $6,500",
          guess_cost_hours: 9,
          question_text: null,
          assumption_text: null,
          client_answer: null,
          approved_assumption: false,
        },
        {
          id: "gap-demo-web-01-photos",
          brief_id: "demo-web-01",
          checklist_item_id: "photos",
          label: "Photography & Visual Media Assets",
          category: "Content",
          status: "red",
          quote: null,
          guess_cost_hours: 6,
          question_text:
            "Will you provide brand photography and bottle shots before sprint week 2?",
          assumption_text:
            "If we don't hear from you, we will assume client will supply high-resolution photography or approve licensed stock imagery.",
          client_answer: null,
          approved_assumption: false,
        },
        {
          id: "gap-demo-web-01-seo",
          brief_id: "demo-web-01",
          checklist_item_id: "seo",
          label: "Technical SEO & Analytics Setup",
          category: "Growth",
          status: "red",
          quote: null,
          guess_cost_hours: 5,
          question_text:
            "Do you need GA4 tracking and custom meta tags configured at launch?",
          assumption_text:
            "If we don't hear from you, we will assume foundational on-page SEO metadata, OpenGraph tags, and GA4 snippet installation.",
          client_answer: null,
          approved_assumption: false,
        },
      ],
    },
  ];
}

function loadLocalDb(): LocalDatabase {
  if (globalThis.__briefreadyStore) {
    return globalThis.__briefreadyStore;
  }

  try {
    if (fs.existsSync(LOCAL_DB_PATH)) {
      const raw = fs.readFileSync(LOCAL_DB_PATH, "utf-8");
      const parsed = JSON.parse(raw) as LocalDatabase;
      if (parsed && Array.isArray(parsed.briefs) && Array.isArray(parsed.users)) {
        parsed.versions ??= [];
        parsed.messages ??= [];
        parsed.scopeChanges ??= [];
        // Ensure seeded users have passwordHash & specialty
        const seededUsers = createSeedUsers();
        for (const su of seededUsers) {
          if (!parsed.users.some((u) => u.email === su.email)) {
            parsed.users.push(su);
          }
        }
        parsed.users = parsed.users.map((u) => ({
          ...u,
          passwordHash: u.passwordHash || hashPassword("BriefReady!2026"),
          email_verified_at: u.email_verified_at ?? (u.id.startsWith("demo-") ? new Date().toISOString() : null),
          email_verification_token_hash: u.email_verification_token_hash ?? null,
          email_verification_expires_at: u.email_verification_expires_at ?? null,
          specialty:
            u.specialty ??
            (u.role === "freelancer"
              ? u.niche === "design"
                ? "Brand Identity & Editorial Design"
                : u.niche === "copywriting"
                ? "Executive Brand & Conversion Copywriting"
                : "Full-Stack Next.js & Commerce Architecture"
              : null),
        }));
        parsed.briefs = parsed.briefs.map((b) => ({
          ...b,
          specialty:
            b.specialty ??
            (b.project_type === "design"
              ? "Brand Identity & Editorial Design"
              : b.project_type === "copywriting"
              ? "Executive Brand & Conversion Copywriting"
              : "Full-Stack Next.js & Commerce Architecture"),
          client_changes: b.client_changes ?? [],
        }));
        globalThis.__briefreadyStore = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore read failure and re-seed
  }

  const seeded: LocalDatabase = {
    users: createSeedUsers(),
    briefs: createSeedBriefs(),
    versions: [],
    messages: [],
    scopeChanges: [],
  };

  globalThis.__briefreadyStore = seeded;
  persistLocalDb(seeded);
  return seeded;
}

function persistLocalDb(db: LocalDatabase): void {
  globalThis.__briefreadyStore = db;
  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(db, null, 2), "utf-8");
  } catch {
    // Non-fatal in read-only runtimes
  }
}

/* ========================= USER & SPECIALTY STORE ========================= */

export async function findUserByEmail(
  email: string
): Promise<StoredUserRecord | null> {
  const cleanEmail = email.trim().toLowerCase();
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("users")
      .select("id,email,role,niche,specialty,full_name,password_hash,email_verified_at,email_verification_token_hash,email_verification_expires_at,created_at")
      .eq("email", cleanEmail)
      .maybeSingle();
    if (error) throw new Error(`Could not look up account: ${error.message}`);
    return data ? mapStoredUser(data) : null;
  }
  const db = loadLocalDb();
  return (
    db.users.find((u) => u.email.trim().toLowerCase() === cleanEmail) ?? null
  );
}

export async function findUserById(
  id: string
): Promise<StoredUserRecord | null> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("users")
      .select("id,email,role,niche,specialty,full_name,password_hash,email_verified_at,email_verification_token_hash,email_verification_expires_at,created_at")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(`Could not load account: ${error.message}`);
    return data ? mapStoredUser(data) : null;
  }
  const db = loadLocalDb();
  return db.users.find((u) => u.id === id) ?? null;
}

export async function saveEmailVerificationChallenge(
  userId: string,
  tokenHash: string,
  expiresAt: string
): Promise<boolean> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("users")
      .update({
        email_verification_token_hash: tokenHash,
        email_verification_expires_at: expiresAt,
      })
      .eq("id", userId)
      .is("email_verified_at", null)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(`Could not prepare email verification: ${error.message}`);
    return Boolean(data);
  }

  const db = loadLocalDb();
  const user = db.users.find((item) => item.id === userId);
  if (!user || user.email_verified_at) return false;
  user.email_verification_token_hash = tokenHash;
  user.email_verification_expires_at = expiresAt;
  persistLocalDb(db);
  return true;
}

export async function verifyUserEmailWithTokenHash(tokenHash: string): Promise<StoredUserRecord | null> {
  const now = new Date().toISOString();
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("users")
      .update({
        email_verified_at: now,
        email_verification_token_hash: null,
        email_verification_expires_at: null,
      })
      .eq("email_verification_token_hash", tokenHash)
      .is("email_verified_at", null)
      .gt("email_verification_expires_at", now)
      .select("id,email,role,niche,specialty,full_name,password_hash,email_verified_at,email_verification_token_hash,email_verification_expires_at,created_at")
      .maybeSingle();
    if (error) throw new Error(`Could not verify email: ${error.message}`);
    return data ? mapStoredUser(data) : null;
  }

  const db = loadLocalDb();
  const user = db.users.find((item) =>
    item.email_verification_token_hash === tokenHash &&
    item.email_verification_expires_at &&
    item.email_verification_expires_at > now &&
    !item.email_verified_at
  );
  if (!user) return null;
  user.email_verified_at = now;
  user.email_verification_token_hash = null;
  user.email_verification_expires_at = null;
  persistLocalDb(db);
  return user;
}

export async function createUserRecord(input: {
  email: string;
  name: string;
  password: string;
  role: UserRole;
  specialty: string | null;
}): Promise<UserRecord> {
  const cleanEmail = input.email.trim().toLowerCase();

  const cleanSpecialty =
    input.role === "freelancer"
      ? input.specialty?.trim() || "Custom Creative Consulting"
      : null;

  const inferredNiche: Niche | null =
    input.role === "freelancer" && cleanSpecialty
      ? inferChecklistTemplate(cleanSpecialty)
      : null;

  const record: StoredUserRecord = {
    id: crypto.randomUUID(),
    email: cleanEmail,
    name: input.name.trim() || cleanEmail.split("@")[0],
    role: input.role,
    niche: inferredNiche,
    specialty: cleanSpecialty,
    passwordHash: hashPassword(input.password),
    email_verified_at: null,
    email_verification_token_hash: null,
    email_verification_expires_at: null,
    created_at: new Date().toISOString(),
  };

  const supabase = getSupabaseServerClient();
  if (supabase) {
    const existing = await findUserByEmail(cleanEmail);
    if (existing) {
      throw new Error("An account with this email address already exists.");
    }
    const { error } = await supabase.from("users").insert({
      id: record.id,
      role: record.role,
      niche: record.niche,
      specialty: record.specialty,
      email: record.email,
      full_name: record.name,
      password_hash: record.passwordHash,
      email_verified_at: null,
      created_at: record.created_at,
    });
    if (error) {
      if (error.code === "23505") {
        throw new Error("An account with this email address already exists.");
      }
      throw new Error(`Could not save account to cloud storage: ${error.message}`);
    }
    return sanitizeUser(record);
  }

  const db = loadLocalDb();
  if (db.users.some((u) => u.email.trim().toLowerCase() === cleanEmail)) {
    throw new Error("An account with this email address already exists.");
  }
  db.users.push(record);
  persistLocalDb(db);
  return sanitizeUser(record);
}

export async function updateFreelancerSpecialty(
  userId: string,
  specialty: string
): Promise<UserRecord | null> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const cleanSpecialty = specialty.trim();
    const { data, error } = await supabase
      .from("users")
      .update({
        specialty: cleanSpecialty,
        niche: inferChecklistTemplate(cleanSpecialty),
      })
      .eq("id", userId)
      .eq("role", "freelancer")
      .select("id,email,role,niche,specialty,full_name,created_at")
      .maybeSingle();
    if (error) throw new Error(`Could not save specialty: ${error.message}`);
    return data ? sanitizeUser(mapStoredUser(data)) : null;
  }
  const db = loadLocalDb();
  const idx = db.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  const cleanSpecialty = specialty.trim();
  db.users[idx] = {
    ...db.users[idx],
    specialty: cleanSpecialty,
    niche: inferChecklistTemplate(cleanSpecialty),
  };
  persistLocalDb(db);
  return sanitizeUser(db.users[idx]);
}

export async function getAvailableSpecialties(): Promise<SpecialtySummary[]> {
  const supabase = getSupabaseServerClient();
  const users = supabase
    ? await (async () => {
        const { data, error } = await supabase
          .from("users")
          .select("id,email,role,niche,specialty,full_name,created_at")
          .eq("role", "freelancer");
        if (error) throw new Error(`Could not load specialties: ${error.message}`);
        return (data ?? []).map(mapStoredUser);
      })()
    : loadLocalDb().users;
  const map = new Map<string, SpecialtySummary>();

  for (const user of users) {
    if (user.role !== "freelancer" || !user.specialty?.trim()) continue;
    const key = user.specialty.trim().toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.freelancerCount += 1;
      existing.freelancers.push({
        id: user.id,
        name: user.name,
        email: user.email,
      });
    } else {
      map.set(key, {
        specialty: user.specialty.trim(),
        template: user.niche ?? inferChecklistTemplate(user.specialty),
        freelancerCount: 1,
        freelancers: [
          {
            id: user.id,
            name: user.name,
            email: user.email,
          },
        ],
      });
    }
  }

  return Array.from(map.values());
}

/* ========================= BRIEFS STORE ========================= */

export async function listBriefs(freelancerId?: string): Promise<BriefRecord[]> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    if (!freelancerId) throw new Error("Freelancer account is required to load briefs.");
    const { data: briefsData, error } = await supabase
      .from("briefs")
      .select("*")
      .eq("freelancer_id", freelancerId)
      .neq("status", "draft")
      .order("updated_at", { ascending: false });
    if (error) throw new Error(`Could not load briefs from cloud storage: ${error.message}`);

    if (!briefsData?.length) return [];
    const { data: gapsData, error: gapsError } = await supabase
      .from("gaps")
      .select("*")
      .in("brief_id", briefsData.map((brief) => brief.id));
    if (gapsError) throw new Error(`Could not load brief details: ${gapsError.message}`);
    const gapsByBrief = new Map<string, GapItem[]>();
    for (const g of (gapsData ?? []) as GapItem[]) {
      const list = gapsByBrief.get(g.brief_id) ?? [];
      list.push(g);
      gapsByBrief.set(g.brief_id, list);
    }

    return briefsData.map((b) => ({
          id: b.id,
          title: b.title ?? "Client Intake Brief",
          freelancer_id: b.freelancer_id,
          client_id: b.client_id,
          client_name: b.client_name ?? null,
          client_email: b.client_email ?? null,
          client_notes: b.client_notes ?? null,
          source_text: b.source_text,
          project_type: b.project_type as Niche,
          specialty: b.specialty ?? b.project_type,
          status: b.status as BriefStatus,
          created_at: b.created_at,
          updated_at: b.updated_at ?? b.created_at,
          last_client_update_at: b.last_client_update_at ?? null,
          unread_by_freelancer: Boolean(b.unread_by_freelancer),
          client_changes: b.client_changes ?? [],
          verified_quotes: (b.verified_quotes ?? []) as VerifiedQuoteItem[],
          llm_mode: (b.llm_mode ?? "mock") as "deepseek" | "mock",
          gaps: sortGapsForClient(b.project_type as Niche, gapsByBrief.get(b.id) ?? []),
    }));
  }

  const db = loadLocalDb();
  return [...db.briefs]
    .filter((brief) => brief.status !== "draft")
    .filter((brief) => !freelancerId || brief.freelancer_id === freelancerId)
    .sort(
    (a, b) =>
      new Date(b.updated_at || b.created_at).getTime() -
      new Date(a.updated_at || a.created_at).getTime()
    );
}

export async function getBriefById(id: string): Promise<BriefRecord | null> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data: brief, error } = await supabase
      .from("briefs")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(`Could not load brief from cloud storage: ${error.message}`);
    if (!brief) return null;

    const { data: gaps, error: gapsError } = await supabase
      .from("gaps")
      .select("*")
      .eq("brief_id", id);
    if (gapsError) throw new Error(`Could not load brief questions: ${gapsError.message}`);

    return {
          id: brief.id,
          title: brief.title ?? "Client Intake Brief",
          freelancer_id: brief.freelancer_id,
          client_id: brief.client_id,
          client_name: brief.client_name ?? null,
          client_email: brief.client_email ?? null,
          client_notes: brief.client_notes ?? null,
          source_text: brief.source_text,
          project_type: brief.project_type as Niche,
          specialty: brief.specialty ?? brief.project_type,
          status: brief.status as BriefStatus,
          created_at: brief.created_at,
          updated_at: brief.updated_at ?? brief.created_at,
          last_client_update_at: brief.last_client_update_at ?? null,
          unread_by_freelancer: Boolean(brief.unread_by_freelancer),
          client_changes: brief.client_changes ?? [],
          verified_quotes: (brief.verified_quotes ?? []) as VerifiedQuoteItem[],
          llm_mode: (brief.llm_mode ?? "mock") as "deepseek" | "mock",
          gaps: sortGapsForClient(brief.project_type as Niche, (gaps ?? []) as GapItem[]),
    };
  }

  const db = loadLocalDb();
  return db.briefs.find((b) => b.id === id) ?? null;
}

export async function listClientRequests(clientId: string): Promise<BriefRecord[]> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data: rows, error } = await supabase
      .from("briefs")
      .select("*")
      .eq("client_id", clientId)
      .order("updated_at", { ascending: false });
    if (error) throw new Error(`Could not load your requests: ${error.message}`);
    if (!rows?.length) return [];

    const { data: gapRows, error: gapsError } = await supabase
      .from("gaps")
      .select("*")
      .in("brief_id", rows.map((row) => row.id));
    if (gapsError) throw new Error(`Could not load request details: ${gapsError.message}`);
    const gapsByBrief = new Map<string, GapItem[]>();
    for (const gap of (gapRows ?? []) as GapItem[]) {
      const list = gapsByBrief.get(gap.brief_id) ?? [];
      list.push(gap);
      gapsByBrief.set(gap.brief_id, list);
    }
    return rows.map((row) => mapBriefRow(
      row,
      sortGapsForClient(row.project_type as Niche, gapsByBrief.get(row.id) ?? [])
    ));
  }

  return loadLocalDb().briefs
    .filter((brief) => brief.client_id === clientId)
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
}

export async function saveClientRequestDraft(input: {
  id?: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  freelancerId: string;
  specialty: string;
  title?: string;
  sourceText: string;
}): Promise<BriefRecord> {
  const supabase = getSupabaseServerClient();
  const db = supabase ? null : loadLocalDb();
  const specialty = input.specialty.trim();
  const projectType = inferChecklistTemplate(specialty);
  const now = new Date().toISOString();
  const title = input.title?.trim() || "Untitled request";
  const sourceText = input.sourceText.trim();

  if (supabase) {
    const { data: freelancer, error: freelancerError } = await supabase
      .from("users")
      .select("id")
      .eq("id", input.freelancerId)
      .eq("role", "freelancer")
      .maybeSingle();
    if (freelancerError) throw new Error(`Could not verify freelancer: ${freelancerError.message}`);
    if (!freelancer) throw new Error("Select an available freelancer before saving this request.");

    const values = {
      title,
      freelancer_id: input.freelancerId,
      client_id: input.clientId,
      client_name: input.clientName.trim(),
      client_email: input.clientEmail.trim().toLowerCase(),
      source_text: sourceText,
      project_type: projectType,
      specialty,
      status: "draft",
      updated_at: now,
    };

    if (input.id) {
      const { data, error } = await supabase
        .from("briefs")
        .update(values)
        .eq("id", input.id)
        .eq("client_id", input.clientId)
        .eq("status", "draft")
        .select("*")
        .maybeSingle();
      if (error) throw new Error(`Could not save your draft: ${error.message}`);
      if (!data) throw new Error("This saved request could not be found. Refresh your requests and try again.");
      return mapBriefRow(data);
    }

    const { data, error } = await supabase
      .from("briefs")
      .insert({
        ...values,
        id: crypto.randomUUID(),
        client_changes: [],
        verified_quotes: [],
        unread_by_freelancer: false,
        llm_mode: "mock",
        created_at: now,
      })
      .select("*")
      .single();
    if (error) throw new Error(`Could not save your draft: ${error.message}`);
    return mapBriefRow(data);
  }

  const localDb = db!;
  const client = localDb.users.find((user) => user.id === input.clientId && user.role === "client");
  const freelancer = localDb.users.find((user) => user.id === input.freelancerId && user.role === "freelancer");
  if (!client || !freelancer) throw new Error("Your account or selected freelancer could not be found.");

  const record: BriefRecord = {
    id: input.id ?? crypto.randomUUID(),
    title,
    freelancer_id: input.freelancerId,
    client_id: input.clientId,
    client_name: input.clientName.trim(),
    client_email: input.clientEmail.trim().toLowerCase(),
    client_notes: null,
    source_text: sourceText,
    project_type: projectType,
    specialty,
    status: "draft",
    created_at: now,
    updated_at: now,
    last_client_update_at: null,
    unread_by_freelancer: false,
    client_changes: [],
    gaps: [],
    verified_quotes: [],
    llm_mode: "mock",
  };
  const existingIndex = localDb.briefs.findIndex(
    (brief) => brief.id === input.id && brief.client_id === input.clientId && brief.status === "draft"
  );
  if (input.id && existingIndex < 0) throw new Error("This saved request could not be found.");
  if (existingIndex >= 0) {
    record.created_at = localDb.briefs[existingIndex].created_at;
    localDb.briefs[existingIndex] = record;
  } else {
    localDb.briefs.unshift(record);
  }
  persistLocalDb(localDb);
  return record;
}

export async function submitClientRequestDraft(
  briefId: string,
  clientId: string
): Promise<BriefRecord> {
  const draft = await getBriefById(briefId);
  if (!draft || draft.client_id !== clientId) {
    throw new Error("Saved request not found.");
  }
  if (draft.status !== "draft") return draft;
  if (draft.source_text.trim().length < 10) {
    throw new Error("Add at least 10 characters describing your project before submitting.");
  }

  const pipeline = await runAnalysisPipeline(
    draft.id,
    draft.project_type,
    draft.source_text
  );
  const now = new Date().toISOString();
  const submittedEvent = {
    id: `chg-submit-${Date.now()}`,
    timestamp: now,
    actor_name: draft.client_name || "Client",
    actor_email: draft.client_email,
    summary: "Client submitted a project request",
    changed_fields: ["Initial project brief"],
  };

  return updateBriefRecord(
    {
      ...draft,
      status: "pending_client",
      gaps: pipeline.gaps,
      verified_quotes: pipeline.verifiedQuotes,
      llm_mode: pipeline.llmMode,
      client_changes: [submittedEvent, ...(draft.client_changes ?? [])],
    },
    { isClientChange: true, eventSummary: submittedEvent.summary }
  );
}

export async function createBriefRecord(input: {
  title?: string;
  freelancerId?: string;
  clientId?: string | null;
  clientName?: string;
  clientEmail?: string;
  sourceText: string;
  specialty?: string;
  niche?: Niche;
}): Promise<BriefRecord> {
  const supabase = getSupabaseServerClient();
  const db = supabase ? null : loadLocalDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  const resolvedSpecialty =
    input.specialty?.trim() ||
    (input.niche === "design"
      ? "Brand Identity & Editorial Design"
      : input.niche === "copywriting"
      ? "Executive Brand & Conversion Copywriting"
      : "Full-Stack Web Architecture");

  const resolvedNiche: Niche =
    input.niche ?? inferChecklistTemplate(resolvedSpecialty);

  // Match to a freelancer with that specialty if freelancerId wasn't explicitly passed
  let resolvedFreelancerId = input.freelancerId;
  if (supabase && resolvedFreelancerId) {
    const { data: freelancer, error } = await supabase
      .from("users")
      .select("id")
      .eq("id", resolvedFreelancerId)
      .eq("role", "freelancer")
      .maybeSingle();
    if (error) throw new Error(`Could not verify freelancer: ${error.message}`);
    if (!freelancer) throw new Error("Choose an available freelancer before submitting the brief.");
  }
  if (!resolvedFreelancerId && supabase) {
    const { data, error } = await supabase
      .from("users")
      .select("id")
      .eq("role", "freelancer")
      .ilike("specialty", resolvedSpecialty)
      .limit(1);
    if (error) throw new Error(`Could not find an available freelancer: ${error.message}`);
    resolvedFreelancerId = data?.[0]?.id;
  } else if (!resolvedFreelancerId && db) {
    const matchingFreelancer = db.users.find(
      (u) =>
        u.role === "freelancer" &&
        u.specialty?.toLowerCase() === resolvedSpecialty.toLowerCase()
    );
    resolvedFreelancerId = matchingFreelancer?.id;
  }
  if (!resolvedFreelancerId) {
    throw new Error("No freelancer is registered for this specialty yet.");
  }

  const pipeline = await runAnalysisPipeline(
    id,
    resolvedNiche,
    input.sourceText
  );

  const inferredTitle =
    input.title?.trim() ||
    input.sourceText
      .split(/[.!?\n]/)[0]
      .trim()
      .slice(0, 56) ||
    "New Client Brief";

  const record: BriefRecord = {
    id,
    title: inferredTitle,
    freelancer_id: resolvedFreelancerId,
    client_id: input.clientId ?? null,
    client_name: input.clientName?.trim() || null,
    client_email: input.clientEmail?.trim() || null,
    client_notes: null,
    source_text: input.sourceText,
    project_type: resolvedNiche,
    specialty: resolvedSpecialty,
    status: "pending_client",
    created_at: now,
    updated_at: now,
    last_client_update_at: input.clientId ? now : null,
    unread_by_freelancer: Boolean(input.clientId),
    client_changes: input.clientId
      ? [
          {
            id: `chg-init-${Date.now()}`,
            timestamp: now,
            actor_name: input.clientName?.trim() || "Client",
            actor_email: input.clientEmail?.trim() || null,
            summary: `Submitted new ${resolvedSpecialty} request`,
            changed_fields: ["Initial Client Brief"],
          },
        ]
      : [],
    gaps: pipeline.gaps,
    verified_quotes: pipeline.verifiedQuotes,
    llm_mode: pipeline.llmMode,
  };

  if (supabase) {
      const { error: insertBriefError } = await supabase.from("briefs").insert({
        id: record.id,
        title: record.title,
        freelancer_id: record.freelancer_id,
        client_id: record.client_id,
        client_name: record.client_name,
        client_email: record.client_email,
        client_notes: record.client_notes,
        source_text: record.source_text,
        project_type: record.project_type,
        specialty: record.specialty,
        status: record.status,
        verified_quotes: record.verified_quotes,
        client_changes: record.client_changes,
        unread_by_freelancer: record.unread_by_freelancer,
        llm_mode: record.llm_mode,
        created_at: record.created_at,
        updated_at: record.updated_at,
      });
      if (insertBriefError) {
        throw new Error(`Could not save brief to cloud storage: ${insertBriefError.message}`);
      }
      if (record.gaps.length > 0) {
        const { error: insertGapsError } = await supabase.from("gaps").insert(
          record.gaps.map((g) => ({
            id: crypto.randomUUID(),
            brief_id: record.id,
            checklist_item_id: g.checklist_item_id,
            label: g.label,
            category: g.category,
            status: g.status,
            quote: g.quote,
            guess_cost_hours: g.guess_cost_hours,
            question_text: g.question_text,
            assumption_text: g.assumption_text,
            client_answer: g.client_answer,
            approved_assumption: g.approved_assumption ?? false,
          }))
        );
        if (insertGapsError) {
          await supabase.from("briefs").delete().eq("id", record.id);
          throw new Error(`Could not save brief questions: ${insertGapsError.message}`);
        }
      }
  }

  if (db) {
    db.briefs.unshift(record);
    persistLocalDb(db);
  }

  emitBriefEvent({
    type: "brief_created",
    briefId: record.id,
    title: record.title,
    timestamp: now,
    summary: `New ${record.specialty} brief created`,
  });

  return record;
}

export async function updateBriefRecord(
  updated: BriefRecord,
  options?: { eventSummary?: string; isClientChange?: boolean }
): Promise<BriefRecord> {
  const now = new Date().toISOString();
  const next: BriefRecord = {
    ...updated,
    updated_at: now,
    last_client_update_at: options?.isClientChange
      ? now
      : updated.last_client_update_at ?? null,
    unread_by_freelancer: options?.isClientChange
      ? true
      : updated.unread_by_freelancer ?? false,
  };

  const supabase = getSupabaseServerClient();
  if (supabase) {
      const { error } = await supabase
        .from("briefs")
        .update({
          client_name: next.client_name,
          client_email: next.client_email,
          client_notes: next.client_notes,
          source_text: next.source_text,
          status: next.status,
          verified_quotes: next.verified_quotes,
          client_changes: next.client_changes,
          last_client_update_at: next.last_client_update_at,
          unread_by_freelancer: next.unread_by_freelancer,
          llm_mode: next.llm_mode,
          updated_at: next.updated_at,
        })
        .eq("id", next.id);
      if (error) throw new Error(`Could not save brief changes: ${error.message}`);

      const { error: deleteGapsError } = await supabase.from("gaps").delete().eq("brief_id", next.id);
      if (deleteGapsError) throw new Error(`Could not update brief questions: ${deleteGapsError.message}`);
      if (next.gaps.length > 0) {
          const { error: insertGapsError } = await supabase.from("gaps").insert(
            next.gaps.map((g) => ({
              id: crypto.randomUUID(),
              brief_id: next.id,
              checklist_item_id: g.checklist_item_id,
              label: g.label,
              category: g.category,
              status: g.status,
              quote: g.quote,
              guess_cost_hours: g.guess_cost_hours,
              question_text: g.question_text,
              assumption_text: g.assumption_text,
              client_answer: g.client_answer,
              approved_assumption: g.approved_assumption ?? false,
            }))
          );
          if (insertGapsError) throw new Error(`Could not save brief questions: ${insertGapsError.message}`);
      }
  }

  if (!supabase) {
    const db = loadLocalDb();
    const idx = db.briefs.findIndex((b) => b.id === next.id);
    if (idx >= 0) {
      db.briefs[idx] = next;
    } else {
      db.briefs.unshift(next);
    }
    persistLocalDb(db);
  }

  emitBriefEvent({
    type: next.status === "locked" ? "brief_locked" : "brief_updated",
    briefId: next.id,
    title: next.title,
    timestamp: now,
    summary: options?.eventSummary,
  });

  return next;
}

const allowedWorkflowTransitions: Record<BriefStatus, BriefStatus[]> = {
  draft: [],
  pending_client: ["accepted", "declined", "needs_info"],
  needs_info: ["accepted", "declined"],
  accepted: ["in_progress", "needs_info"],
  declined: [],
  in_progress: ["needs_info", "completed"],
  completed: [],
  locked: [],
};

export async function updateBriefWorkflowStatus(
  brief: BriefRecord,
  status: BriefStatus,
  actorName: string
): Promise<BriefRecord> {
  if (brief.status === status) return brief;
  if (!allowedWorkflowTransitions[brief.status]?.includes(status)) {
    throw new Error("That request status change is not allowed.");
  }
  const now = new Date().toISOString();
  const next: BriefRecord = {
    ...brief,
    status,
    updated_at: now,
    client_changes: [
      {
        id: "chg-status-" + crypto.randomUUID(),
        timestamp: now,
        actor_name: actorName,
        summary: "Request status changed to " + status.replaceAll("_", " "),
        changed_fields: ["Request status"],
      },
      ...(brief.client_changes ?? []),
    ],
  };
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { error } = await supabase.from("briefs").update({
      status: next.status,
      client_changes: next.client_changes,
      updated_at: now,
    }).eq("id", brief.id).eq("freelancer_id", brief.freelancer_id);
    if (error) throw new Error("Could not update request status: " + error.message);
  } else {
    const db = loadLocalDb();
    const index = db.briefs.findIndex((item) => item.id === brief.id);
    if (index < 0) throw new Error("Request not found.");
    db.briefs[index] = next;
    persistLocalDb(db);
  }
  emitBriefEvent({
    type: "brief_updated",
    briefId: next.id,
    title: next.title,
    timestamp: now,
    summary: "Request status changed to " + status.replaceAll("_", " "),
  });
  return next;
}

export async function listBriefMessages(briefId: string): Promise<BriefMessage[]> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("brief_messages")
      .select("*")
      .eq("brief_id", briefId)
      .order("created_at", { ascending: true })
      .limit(500);
    if (error) throw new Error("Could not load project messages: " + error.message);
    return (data ?? []) as BriefMessage[];
  }
  return loadLocalDb().messages
    .filter((message) => message.brief_id === briefId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function createBriefMessage(input: {
  briefId: string;
  senderId: string;
  senderName: string;
  senderRole: "client" | "freelancer";
  clientMessageId: string;
  body: string;
}): Promise<BriefMessage> {
  const now = new Date().toISOString();
  const message: BriefMessage = {
    id: crypto.randomUUID(),
    brief_id: input.briefId,
    sender_id: input.senderId,
    sender_name: input.senderName,
    sender_role: input.senderRole,
    client_message_id: input.clientMessageId,
    body: input.body.trim(),
    created_at: now,
  };
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data: previous, error: lookupError } = await supabase
      .from("brief_messages")
      .select("*")
      .eq("brief_id", input.briefId)
      .eq("sender_id", input.senderId)
      .eq("client_message_id", input.clientMessageId)
      .maybeSingle();
    if (lookupError) throw new Error("Could not check message delivery: " + lookupError.message);
    if (previous) return previous as BriefMessage;
    const { data, error } = await supabase
      .from("brief_messages")
      .insert(message)
      .select("*")
      .single();
    if (error?.code === "23505") {
      const { data: delivered } = await supabase
        .from("brief_messages")
        .select("*")
        .eq("brief_id", input.briefId)
        .eq("sender_id", input.senderId)
        .eq("client_message_id", input.clientMessageId)
        .maybeSingle();
      if (delivered) return delivered as BriefMessage;
    }
    if (error) throw new Error("Could not send message: " + error.message);
    return data as BriefMessage;
  }
  const db = loadLocalDb();
  const previous = db.messages.find((item) =>
    item.brief_id === input.briefId &&
    item.sender_id === input.senderId &&
    item.client_message_id === input.clientMessageId
  );
  if (previous) return previous;
  db.messages.push(message);
  persistLocalDb(db);
  return message;
}

export async function listScopeChanges(briefId: string): Promise<ScopeChangeRequest[]> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("scope_change_requests")
      .select("*")
      .eq("brief_id", briefId)
      .order("created_at", { ascending: false });
    if (error) throw new Error("Could not load proposed scope changes: " + error.message);
    return (data ?? []) as ScopeChangeRequest[];
  }
  return loadLocalDb().scopeChanges
    .filter((item) => item.brief_id === briefId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function createScopeChange(input: Omit<ScopeChangeRequest, "id" | "created_at" | "review_status" | "review_note" | "reviewed_at">): Promise<ScopeChangeRequest> {
  const scopeChange: ScopeChangeRequest = {
    ...input,
    id: crypto.randomUUID(),
    review_status: "pending",
    review_note: null,
    created_at: new Date().toISOString(),
    reviewed_at: null,
  };
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data: previous, error: lookupError } = await supabase
      .from("scope_change_requests")
      .select("*")
      .eq("brief_id", input.brief_id)
      .eq("proposed_by", input.proposed_by)
      .eq("submission_id", input.submission_id)
      .maybeSingle();
    if (lookupError) throw new Error("Could not check scope submission: " + lookupError.message);
    if (previous) return previous as ScopeChangeRequest;
    const { data, error } = await supabase
      .from("scope_change_requests")
      .insert(scopeChange)
      .select("*")
      .single();
    if (error?.code === "23505") {
      const { data: delivered } = await supabase
        .from("scope_change_requests")
        .select("*")
        .eq("brief_id", input.brief_id)
        .eq("proposed_by", input.proposed_by)
        .eq("submission_id", input.submission_id)
        .maybeSingle();
      if (delivered) return delivered as ScopeChangeRequest;
    }
    if (error) throw new Error("Could not save scope review: " + error.message);
    return data as ScopeChangeRequest;
  }
  const db = loadLocalDb();
  const previous = db.scopeChanges.find((item) =>
    item.brief_id === input.brief_id &&
    item.proposed_by === input.proposed_by &&
    item.submission_id === input.submission_id
  );
  if (previous) return previous;
  db.scopeChanges.unshift(scopeChange);
  persistLocalDb(db);
  return scopeChange;
}

export async function reviewScopeChange(input: {
  id: string;
  briefId: string;
  status: ScopeReviewStatus;
  note: string | null;
}): Promise<ScopeChangeRequest | null> {
  const now = new Date().toISOString();
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data: existing, error: lookupError } = await supabase
      .from("scope_change_requests")
      .select("*")
      .eq("id", input.id)
      .eq("brief_id", input.briefId)
      .maybeSingle();
    if (lookupError) throw new Error("Could not check scope review status: " + lookupError.message);
    if (existing && existing.review_status !== "pending") {
      return existing.review_status === input.status ? existing as ScopeChangeRequest : null;
    }
    const { data, error } = await supabase
      .from("scope_change_requests")
      .update({ review_status: input.status, review_note: input.note, reviewed_at: now })
      .eq("id", input.id)
      .eq("brief_id", input.briefId)
      .eq("review_status", "pending")
      .select("*")
      .maybeSingle();
    if (error) throw new Error("Could not save scope review decision: " + error.message);
    return data as ScopeChangeRequest | null;
  }
  const db = loadLocalDb();
  const index = db.scopeChanges.findIndex((item) =>
    item.id === input.id && item.brief_id === input.briefId
  );
  if (index < 0) return null;
  if (db.scopeChanges[index].review_status !== "pending") {
    return db.scopeChanges[index].review_status === input.status ? db.scopeChanges[index] : null;
  }
  db.scopeChanges[index] = {
    ...db.scopeChanges[index],
    review_status: input.status,
    review_note: input.note,
    reviewed_at: now,
  };
  persistLocalDb(db);
  return db.scopeChanges[index];
}

export async function markBriefRead(id: string): Promise<BriefRecord | null> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("briefs")
      .update({ unread_by_freelancer: false })
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(`Could not mark brief as read: ${error.message}`);
    return data ? getBriefById(id) : null;
  }
  const db = loadLocalDb();
  const idx = db.briefs.findIndex((b) => b.id === id);
  if (idx === -1) return null;
  db.briefs[idx] = {
    ...db.briefs[idx],
    unread_by_freelancer: false,
  };
  persistLocalDb(db);
  return db.briefs[idx];
}

export async function lockBriefVersion(
  brief: BriefRecord,
  reportJson: BriefVersion["report_json"]
): Promise<{ brief: BriefRecord; version: BriefVersion }> {
  if (brief.status === "locked") {
    const existing = (await getVersionsForBrief(brief.id)).find((version) => version.locked);
    if (existing) return { brief, version: existing };
  }
  const version: BriefVersion = {
    id: crypto.randomUUID(),
    brief_id: brief.id,
    report_json: reportJson,
    locked: true,
    created_at: new Date().toISOString(),
  };

  const supabase = getSupabaseServerClient();
  if (supabase) {
      const { error } = await supabase.from("versions").insert({
        id: version.id,
        brief_id: version.brief_id,
        report_json: version.report_json,
        locked: true,
        created_at: version.created_at,
      });
      if (error) throw new Error(`Could not save the locked brief snapshot: ${error.message}`);
  }

  const lockedBrief = await updateBriefRecord(
    {
      ...brief,
      status: "locked",
    },
    { eventSummary: "Brief locked & PDF snapshot created" }
  );

  if (!supabase) {
    const db = loadLocalDb();
    db.versions.unshift(version);
    persistLocalDb(db);
  }

  return { brief: lockedBrief, version };
}

export async function getVersionsForBrief(
  briefId: string
): Promise<BriefVersion[]> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("versions")
      .select("*")
      .eq("brief_id", briefId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(`Could not load brief snapshots: ${error.message}`);
    return (data ?? []).map((version) => ({
      id: version.id,
      brief_id: version.brief_id,
      report_json: version.report_json as BriefVersion["report_json"],
      locked: Boolean(version.locked),
      created_at: version.created_at,
    }));
  }
  const db = loadLocalDb();
  return db.versions.filter((v) => v.brief_id === briefId);
}
