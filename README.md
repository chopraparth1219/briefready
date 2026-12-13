# BriefReady

BriefReady turns a client request into an evidence-based project brief. It highlights what is confirmed (green), vague (amber), or missing (red), asks AI-generated follow-up questions one at a time, and keeps the client and assigned freelancer working in the same request workspace.

## Product flow

1. A client or freelancer creates an account, verifies the email address from a one-time link, and signs in to the matching portal. Unverified accounts cannot log in.
2. The client saves a request draft and submits it. The freelancer can also analyze a request they received outside the client portal.
3. For website requests, BriefReady first clarifies the site's purpose, intended audience, what visitors should be able to do, sign-in needs, and visual style. It then asks about pages and materials before lower-priority delivery details. Every question and assumption is written for the client's request in everyday language.
4. The client answers or explicitly approves an assumption. The brief is re-analyzed and the next question is generated from the latest request and answers.
5. The assigned freelancer can accept, decline, request information, start work, and mark work complete. Both participants can use the request's private in-app chat.
6. After the freelancer accepts and all questions are resolved or assumptions approved, the freelancer can lock a version and download its PDF. Later scope proposals are compared to that locked snapshot and require a freelancer decision.

The red, amber, and green status legend appears in both portals. AI-generated assumptions are suggestions for the client to confirm; they are not treated as client facts until approved.

## Architecture

- **Web:** Next.js App Router, React, TypeScript, Tailwind CSS. The dark graphite and silver motion theme respects reduced-motion settings.
- **Authentication:** server-side signed sessions, role-specific client and freelancer portals, salted scrypt password hashes, and one-time email verification links that expire after 24 hours. Verification tokens are hashed in Supabase; unverified accounts cannot log in. SMTP credentials and database service keys stay server-only.
- **Data:** Supabase Postgres accessed by server routes using the Supabase service key. Row Level Security remains enabled and public browser roles cannot read application records. When Supabase is absent in local development, the app uses a local JSON demo store.
- **AI:** DeepSeek chat completions. The model extracts candidate exact quotes and produces contextual questions and assumption suggestions. Server code checks evidence against the original text and verifies AI output before saving it. AI errors are shown to the user; production does not silently substitute fixed questions. `MOCK_LLM=1` explicitly enables deterministic demo prompts for local development only.
- **Collaboration:** authenticated API routes authorize the request's client or assigned freelancer before reading or writing messages, status, replies, or scope reviews. Chat refreshes by polling; it does not require a third-party messaging account.
- **Exports:** locked brief snapshots are stored as versions and rendered to PDF on the server.

## Requirements

- Node.js 20 or newer
- npm
- A Supabase project
- A DeepSeek API key for AI-powered use
- An SMTP account for email verification (Gmail can be used with a Google App Password)

## Run locally

1. Clone this repository and run `npm ci`.
2. Copy `.env.example` to `.env.local` and set the variables below.
3. In Supabase SQL Editor, run `src/lib/supabase/migrations.sql`, `src/lib/supabase/round3_migration.sql`, and `src/lib/supabase/email_verification_migration.sql` in order.
4. Run `npm run dev` and open `http://localhost:3000`.

For a local UI demo without an AI key, set `MOCK_LLM=1`. These deterministic demo prompts are visibly labeled as demo mode and are not AI results. Use real Supabase and a valid DeepSeek key to check production behavior.

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes for cloud storage | Supabase project URL |
| `SUPABASE_SECRET_KEY` | Yes for cloud storage | Server-only Supabase secret/service-role key; never expose it to the browser |
| `AUTH_SECRET` | Yes | Long random secret for signing sessions |
| `DEEPSEEK_API_KEY` | Yes for AI | DeepSeek API key for extraction, questions, assumptions, and scope analysis |
| `MOCK_LLM` | No | Set to `1` only for an explicitly labeled local demo; leave unset or `0` for AI mode |
| `SMTP_HOST` | Yes for email verification | SMTP server; for Gmail use `smtp.gmail.com` |
| `SMTP_PORT` | Yes for email verification | SMTP port; use `465` for Gmail |
| `SMTP_USER` | Yes for email verification | SMTP account email address |
| `SMTP_PASSWORD` | Yes for email verification | SMTP password or Google App Password; keep server-only |
| `SMTP_FROM_EMAIL` | Yes for email verification | Sender name and address, e.g. `BriefReady <you@gmail.com>` |
| `NEXT_PUBLIC_APP_URL` | Recommended | Canonical public site URL used in verification links |

Set these in the hosting provider's server environment settings as well as locally. Do not commit `.env.local` or production secrets.

## Deploy to Vercel

1. Keep this project connected to the existing BriefReady GitHub repository and deploy its `main` branch.
2. Add the environment variables above in Vercel's Production environment. Set `MOCK_LLM=0` (or leave it unset), provide a valid DeepSeek API key, and set `NEXT_PUBLIC_APP_URL` to the deployed site URL.
3. For Gmail SMTP, turn on 2-Step Verification in the Google account, create an App Password, then set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM_EMAIL` in Vercel. No DNS setup is needed. The app does not sign in a user if sending a signup verification email fails.
4. Run the SQL files in order in Supabase SQL Editor, including `src/lib/supabase/email_verification_migration.sql`. This adds email verification state and makes existing accounts verify once before their next sign-in.
5. Redeploy after the environment variables and SQL migration are ready. SMTP sends the email; the Supabase SQL migration only stores verification status and hashed tokens.
6. Create one test client account and one freelancer account. Confirm each email before signing in, then submit a request, answer a generated question, check both dashboards, send a chat message from each account, accept the request, resolve remaining questions, lock and download the PDF, then submit and review a scope proposal.

## Checks

Run `npm run lint` and `npm run build` before deploying. The production workflow also depends on the Supabase migrations and valid Vercel environment variables; a successful code build alone does not confirm those external services are configured.

## Current limits

- Chat refreshes on a short polling interval rather than a push connection.
- AI output quality depends on the configured DeepSeek model and service availability. If the AI request fails, BriefReady displays an error and preserves the client's saved draft.
- Gmail SMTP is a quick setup option with sending limits and may reject automated traffic. For higher-volume production, replace it with another SMTP provider; this does not require changing the verification database schema.
- PDF export requires a brief to be accepted, all open questions to be answered or assumptions explicitly approved, and the freelancer to lock the version.

## Roadmap

- Add push-based messaging and unread indicators.
- Add email notifications for new client replies, messages, and freelancer decisions.
- Add richer file attachments and milestone/payment tracking after validating the core workflow with real users.
