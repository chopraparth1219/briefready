-- BriefReady PostgreSQL / Supabase Migration
-- Run in Supabase SQL Editor to provision tables and Row-Level Security (RLS)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. USERS
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role TEXT NOT NULL CHECK (role IN ('freelancer', 'client')),
  niche TEXT CHECK (niche IN ('web_dev', 'design', 'copywriting')),
  specialty TEXT,
  email TEXT UNIQUE,
  full_name TEXT,
  password_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. BRIEFS
CREATE TABLE IF NOT EXISTS public.briefs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL DEFAULT 'Untitled Client Brief',
  freelancer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  client_name TEXT,
  client_email TEXT,
  client_notes TEXT,
  source_text TEXT NOT NULL,
  project_type TEXT NOT NULL CHECK (project_type IN ('web_dev', 'design', 'copywriting')),
  specialty TEXT NOT NULL DEFAULT 'Custom Studio Specialty',
  status TEXT NOT NULL DEFAULT 'pending_client' CHECK (status IN ('draft', 'pending_client', 'locked')),
  verified_quotes JSONB NOT NULL DEFAULT '[]'::jsonb,
  client_changes JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_client_update_at TIMESTAMPTZ,
  unread_by_freelancer BOOLEAN NOT NULL DEFAULT FALSE,
  llm_mode TEXT NOT NULL DEFAULT 'mock',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. GAPS
CREATE TABLE IF NOT EXISTS public.gaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brief_id UUID NOT NULL REFERENCES public.briefs(id) ON DELETE CASCADE,
  checklist_item_id TEXT NOT NULL,
  label TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Scope',
  status TEXT NOT NULL CHECK (status IN ('red', 'amber', 'confirmed')),
  quote TEXT,
  guess_cost_hours INTEGER NOT NULL DEFAULT 0,
  question_text TEXT,
  assumption_text TEXT,
  client_answer TEXT,
  approved_assumption BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. VERSIONS
CREATE TABLE IF NOT EXISTS public.versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brief_id UUID NOT NULL REFERENCES public.briefs(id) ON DELETE CASCADE,
  report_json JSONB NOT NULL,
  locked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_briefs_freelancer_id ON public.briefs(freelancer_id);
CREATE INDEX IF NOT EXISTS idx_briefs_client_id ON public.briefs(client_id);
CREATE INDEX IF NOT EXISTS idx_gaps_brief_id ON public.gaps(brief_id);
CREATE INDEX IF NOT EXISTS idx_versions_brief_id ON public.versions(brief_id);

-- Enable RLS
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.briefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.versions ENABLE ROW LEVEL SECURITY;

-- Drop this migration's policies first so it can safely be run again.
DROP POLICY IF EXISTS "Users can view own profile" ON public.users;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.users;
DROP POLICY IF EXISTS "Users can update own profile" ON public.users;
DROP POLICY IF EXISTS "Freelancers can manage their own briefs" ON public.briefs;
DROP POLICY IF EXISTS "Clients can view assigned briefs" ON public.briefs;
DROP POLICY IF EXISTS "Clients can update assigned brief replies" ON public.briefs;
DROP POLICY IF EXISTS "Brief participants can view gaps" ON public.gaps;
DROP POLICY IF EXISTS "Freelancers can manage gaps on their briefs" ON public.gaps;
DROP POLICY IF EXISTS "Clients can answer gaps on open briefs" ON public.gaps;
DROP POLICY IF EXISTS "Brief participants can view locked versions" ON public.versions;
DROP POLICY IF EXISTS "Freelancers can create locked versions" ON public.versions;

-- Users Policies
CREATE POLICY "Users can view own profile"
  ON public.users FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.users FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.users FOR UPDATE
  USING (auth.uid() = id);

-- Briefs Policies
CREATE POLICY "Freelancers can manage their own briefs"
  ON public.briefs FOR ALL
  USING (auth.uid() = freelancer_id)
  WITH CHECK (auth.uid() = freelancer_id);

CREATE POLICY "Clients can view assigned briefs"
  ON public.briefs FOR SELECT
  USING (auth.uid() = client_id OR status = 'pending_client');

CREATE POLICY "Clients can update assigned brief replies"
  ON public.briefs FOR UPDATE
  USING (auth.uid() = client_id OR status = 'pending_client');

-- Gaps Policies
CREATE POLICY "Brief participants can view gaps"
  ON public.gaps FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.briefs b
      WHERE b.id = gaps.brief_id
        AND (b.freelancer_id = auth.uid() OR b.client_id = auth.uid() OR b.status = 'pending_client')
    )
  );

CREATE POLICY "Freelancers can manage gaps on their briefs"
  ON public.gaps FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.briefs b
      WHERE b.id = gaps.brief_id AND b.freelancer_id = auth.uid()
    )
  );

CREATE POLICY "Clients can answer gaps on open briefs"
  ON public.gaps FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.briefs b
      WHERE b.id = gaps.brief_id
        AND (b.client_id = auth.uid() OR b.status = 'pending_client')
        AND b.status <> 'locked'
    )
  );

-- Versions Policies
CREATE POLICY "Brief participants can view locked versions"
  ON public.versions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.briefs b
      WHERE b.id = versions.brief_id
        AND (  b.freelancer_id = auth.uid() OR b.client_id = auth.uid())
    )
  );

CREATE POLICY "Freelancers can create locked versions"
  ON public.versions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.briefs b
      WHERE b.id = versions.brief_id AND b.freelancer_id = auth.uid()
    )
  );
