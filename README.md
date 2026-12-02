# נועה גורלניק — תנועה ונשימה

Noa Guralnik's online movement-lesson library: a Hebrew (RTL) subscription site. Visitors register,
get a 30-day trial without payment details, and then continue with a monthly or yearly subscription.
Lessons are hosted on Vimeo; the folder structure of the Vimeo account is the structure of the library.

## Stack

- **Next.js 16** (App Router, Turbopack) · **React 19** · **TypeScript** · **Tailwind CSS 4**
- **Supabase** — Auth (e-mail + password, Google) and Postgres with row-level security
- **Vimeo** — lessons, folders and thumbnails (read-only API) and the embedded player
- **PayPal Subscriptions** — monthly / yearly plans, webhook, daily reconciliation
- **Resend** — transactional e-mail and the newsletter
- **Vitest** — unit tests for the access, billing and e-mail rules (everything external is mocked)
- Hosted on **Vercel** (one daily cron job, see `vercel.json`)

## Run it locally

```bash
npm install
cp env.example .env.local   # then fill in the values
npm run dev                 # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | development server |
| `npm run build` / `npm start` | production build / serve it |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | type check |
| `npm test` | unit tests (no network, no database) |

## Environment variables

Names only — `env.example` explains each one. Real values live in `.env.local` (never committed) and in
Vercel → Settings → Environment Variables. `NEXT_PUBLIC_*` values reach the browser; the rest are server-only.

| Area | Variables |
|---|---|
| Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| PayPal | `PAYPAL_MODE`, `NEXT_PUBLIC_PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `NEXT_PUBLIC_PAYPAL_PLAN_ID_MONTHLY`, `NEXT_PUBLIC_PAYPAL_PLAN_ID_YEARLY`, `PAYPAL_WEBHOOK_ID` |
| Daily job | `CRON_SECRET` |
| Vimeo | `VIMEO_ACCESS_TOKEN`, `NEXT_PUBLIC_VIMEO_APP_ID` |
| E-mail | `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `NOA_EMAIL`, `ADMIN_EMAIL`, `UNSUBSCRIBE_SECRET` |
| Site | `NEXT_PUBLIC_SITE_URL` (public origin: links in e-mails, sharing tags, `robots.txt`, `sitemap.xml`) |

While the PayPal values are missing, `/packages` shows "התשלום יופעל בקרוב" and nobody is charged.
`/admin/billing` checks every value and says what is still missing.

## Where things are

| Path | What |
|---|---|
| `src/app` | routes: home, `/packages`, auth pages, legal pages, the library (`/videos`), `/profile`, `/admin`, API routes |
| `src/components/site` | the design system (layout, buttons, fields, cards, header, footer) |
| `src/components/{home,library,account,admin,legal}` | page-level components |
| `src/config/site.ts` | site name, prices, contact and business details, legal version |
| `src/content/home.ts` | all homepage copy |
| `src/lib/access.ts` | the one place that decides who may watch lessons |
| `src/lib/{folders,vimeo}.ts` | the library: Vimeo folders + `folder_settings` |
| `src/lib/paypal.ts`, `src/lib/billing/` | subscriptions, webhook, daily job, go-live checks |
| `src/lib/email.ts`, `src/lib/emails/` | every e-mail the site sends |
| `src/proxy.ts` | session refresh and the sign-in / admin guards |
| `supabase/migrations/` | the database, as dated, idempotent SQL files (run in the Supabase SQL editor, in order) |
| `tests/` | unit tests |

## Documentation

- `docs/design-system.md` — tokens, components, motion, RTL and imagery rules. Read before touching UI.
  A live reference of every component is at `/styleguide` (development only).
- `docs/paypal-go-live.md` — step by step from "no PayPal account" to taking subscriptions, with a test script.
- `public/img/stills/README.md` — the curated stills used on the homepage and as folder covers.
- `email-templates/README.md` — the Supabase Auth e-mail templates (confirmation, password reset).
- `GOOGLE_OAUTH_SETUP.md` — Google sign-in setup in Supabase.
- `env.example` — every environment variable, with comments.

## Before going live

- Fill in the business details in `src/config/site.ts` (`LEGAL`, `CONTACT`) — the legal pages and the
  purchase e-mail print them.
- Run the two dated migrations on the production database and finish `docs/paypal-go-live.md`.
- Set `NEXT_PUBLIC_SITE_URL` to the live `https://` origin.
