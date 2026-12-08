# BriefReady

BriefReady turns client messages into clear project briefs, points out missing details, and keeps client answers in a freelancer dashboard.

## Run locally

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and add your Supabase values.
3. Run the SQL in `src/lib/supabase/migrations.sql` in the Supabase SQL Editor.
4. Start the app with `npm run dev`.

When Supabase is not configured during local development, the app uses `.briefready-local-db.json` for a disposable local demo. Production requires Supabase configuration and will show an error rather than claiming data was saved when it was not.

## Deploy

In your hosting provider's server environment settings, add:

- `NEXT_PUBLIC_SUPABASE_URL`: your Supabase project URL.
- `SUPABASE_SECRET_KEY`: the server-only secret key from Supabase. Keep it secret and never add a `NEXT_PUBLIC_` prefix.
- `AUTH_SECRET`: a long random secret used to sign login sessions.
- `DEEPSEEK_API_KEY`: required for AI extraction and client-specific follow-up questions in production.
- `MOCK_LLM`: optional; set to `1` only when you intentionally want to disable AI and use the built-in questions.

Run the SQL migration before deploying. Accounts are saved in `public.users`; passwords are stored as salted scrypt hashes, never as plain text. Briefs, answers, change history, and locked PDF snapshots are stored in `public.briefs`, `public.gaps`, and `public.versions`. The secret key is used only on the server to access these tables. Never add it to client-side code or commit it to Git.

After setting these values, redeploy the app. Then create a new account and submit a brief to confirm both appear in the cloud dashboard.

## Scripts

- `npm run dev` — local development server
- `npm run build` — production build
- `npm run start` — serve a production build
- `npm run lint` — lint the project
