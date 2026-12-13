-- Round 3 BriefReady additions. Run once in the Supabase SQL editor after migrations.sql.
-- App access to these tables is through authenticated server API routes only.

ALTER TABLE public.briefs
  DROP CONSTRAINT IF EXISTS briefs_status_check;
ALTER TABLE public.briefs
  ADD CONSTRAINT briefs_status_check CHECK (
    status IN ('draft', 'pending_client', 'needs_info', 'accepted', 'declined', 'in_progress', 'completed', 'locked')
  );

-- This application authenticates through its signed server session, not Supabase Auth.
-- Remove the old policies that exposed every pending brief to any anonymous API caller.
DROP POLICY IF EXISTS "Freelancers can manage their own briefs" ON public.briefs;
DROP POLICY IF EXISTS "Clients can view assigned briefs" ON public.briefs;
DROP POLICY IF EXISTS "Clients can update assigned brief replies" ON public.briefs;
DROP POLICY IF EXISTS "Brief participants can view gaps" ON public.gaps;
DROP POLICY IF EXISTS "Freelancers can manage gaps on their briefs" ON public.gaps;
DROP POLICY IF EXISTS "Clients can answer gaps on open briefs" ON public.gaps;
DROP POLICY IF EXISTS "Brief participants can view locked versions" ON public.versions;
DROP POLICY IF EXISTS "Freelancers can create locked versions" ON public.versions;

-- Service-role access stays server-side. Public browser keys cannot read or mutate app records.
REVOKE ALL ON public.users, public.briefs, public.gaps, public.versions FROM anon, authenticated;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.briefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.versions ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.brief_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brief_id UUID NOT NULL REFERENCES public.briefs(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('client', 'freelancer')),
  client_message_id UUID NOT NULL,
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 4000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (brief_id, sender_id, client_message_id)
);
CREATE INDEX IF NOT EXISTS idx_brief_messages_brief_created
  ON public.brief_messages(brief_id, created_at);
ALTER TABLE public.brief_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.brief_messages FROM anon, authenticated;
GRANT ALL ON public.brief_messages TO service_role;

CREATE TABLE IF NOT EXISTS public.scope_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brief_id UUID NOT NULL REFERENCES public.briefs(id) ON DELETE CASCADE,
  proposed_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  submission_id UUID NOT NULL,
  proposer_name TEXT NOT NULL,
  proposal_text TEXT NOT NULL CHECK (length(trim(proposal_text)) BETWEEN 10 AND 3000),
  classification TEXT NOT NULL CHECK (classification IN ('in_scope', 'new_scope', 'unclear')),
  rationale TEXT NOT NULL,
  matched_scope_excerpt TEXT,
  impact_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'accepted', 'declined')),
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  UNIQUE (brief_id, proposed_by, submission_id)
);
CREATE INDEX IF NOT EXISTS idx_scope_changes_brief_created
  ON public.scope_change_requests(brief_id, created_at DESC);
ALTER TABLE public.scope_change_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.scope_change_requests FROM anon, authenticated;
GRANT ALL ON public.scope_change_requests TO service_role;
