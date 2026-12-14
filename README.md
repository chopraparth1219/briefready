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

Both sign-in pages include a button to autofill a shared demo account. On the first valid demo sign-in, the server creates both demo users in the configured store so a reviewer can try the client-to-freelancer request flow. Demo activity is shared between visitors; do not enter private information in these accounts.

## Architecture

- **Web:** Next.js App Router, React, TypeScript, Tailwind CSS. The dark graphite and silver motion theme respects reduced-motion settings.
- **Authentication:** server-side signed sessions, role-specific client and freelancer portals, salted scrypt password hashes, and Gmail-address validation. Email addresses must end in `@gmail.com`; the app does not send verification emails.
- **Data:** Supabase Postgres accessed by server routes using the Supabase service key. Row Level Security remains enabled and public browser roles cannot read application records. When Supabase is absent in local development, the app uses a local JSON demo store.
- **AI:** DeepSeek chat completions. The model extracts candidate exact quotes and produces contextual questions and assumption suggestions. Server code checks evidence against the original text and verifies AI output before saving it. AI errors are shown to the user; production does not silently substitute fixed questions. `MOCK_LLM=1` explicitly enables deterministic demo prompts for local development only.
- **Collaboration:** authenticated API routes authorize the request's client or assigned freelancer before reading or writing messages, status, replies, or scope reviews. Chat refreshes by polling; it does not require a third-party messaging account.
- **Exports:** locked brief snapshots are stored as versions and rendered to PDF on the server.

## Requirements

- Node.js 20 or newer
- npm
- A Supabase project
- A DeepSeek API key for AI-powered use

## Run locally

1. Clone this repository and run `npm ci`.
2. Copy `.env.example` to `.env.local` and set the variables below.
3. In Supabase SQL Editor, run `src/lib/supabase/migrations.sql` and `src/lib/supabase/round3_migration.sql` in order.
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
| `API_BACKEND_URL` | Yes for split Render/Vercel hosting | Render service URL, set on Vercel only so `/api/*` requests are proxied to Render |

Set these in the hosting provider's server environment settings as well as locally. Do not commit `.env.local` or production secrets.

## Deploy to Vercel

1. Keep this project connected to the existing BriefReady GitHub repository and deploy its `main` branch.
2. Add the environment variables above in Vercel's Production environment. Set `MOCK_LLM=0` (or leave it unset) and provide a valid DeepSeek API key.
3. Run `src/lib/supabase/migrations.sql` and `src/lib/supabase/round3_migration.sql` in Supabase SQL Editor if they have not already been applied.
4. Redeploy after environment variables and database setup are ready.
5. Create one Gmail-address client account and one Gmail-address freelancer account, then submit a request, answer a generated question, check both dashboards, send a chat message from each account, accept the request, resolve remaining questions, lock and download the PDF, then submit and review a scope proposal.

## Deploy the API on Render and the web app on Vercel

The same Next.js project runs as a web service on Render. Set `API_BACKEND_URL` in Vercel to the Render service URL; the Vercel deployment then proxies `/api/*` requests to Render. Keep Supabase as the persistent data store.

1. In Render, create a Blueprint from this repository and select `render.yaml`. Set the prompted `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `AUTH_SECRET`, and `DEEPSEEK_API_KEY` values. Use the same Supabase project and authentication secret as the existing deployment.
2. Wait for the `briefready-api` service to deploy and for `/api/health` to report `{ "ok": true }`. Copy its `https://…onrender.com` URL.
3. In Vercel, add `API_BACKEND_URL` with that Render URL in Production, then redeploy the Vercel frontend. `/api/*`, including session cookies and the live event stream, will be served through the Render API.
4. For a warm hackathon demo on Render Free, create an account at [RenderPing](https://renderping.amudhanmohan.in/), add the Render service's `/api/health` URL, and select a 10-minute interval. RenderPing is an independent third-party service; a ping can reduce cold starts but does not provide an uptime guarantee.

## Checks

Run `npm run lint` and `npm run build` before deploying. The production workflow also depends on the Supabase migrations and valid Vercel environment variables; a successful code build alone does not confirm those external services are configured.

## Current limits

- Chat refreshes on a short polling interval rather than a push connection.
- AI output quality depends on the configured DeepSeek model and service availability. If the AI request fails, BriefReady displays an error and preserves the client's saved draft.
- PDF export requires a brief to be accepted, all open questions to be answered or assumptions explicitly approved, and the freelancer to lock the version.

## Roadmap

- Add push-based messaging and unread indicators.
- Add email notifications for new client replies, messages, and freelancer decisions.
- Add richer file attachments and milestone/payment tracking after validating the core workflow with real users.
