-- Require an email confirmation before a client or freelancer can sign in.
-- Existing accounts start unverified and can request a verification link from sign-in.

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS email_verification_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS email_verification_expires_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_verification_token_hash
  ON public.users(email_verification_token_hash)
  WHERE email_verification_token_hash IS NOT NULL;
