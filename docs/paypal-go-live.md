# PayPal go-live — from "no account" to "taking subscriptions"

Everything in the code is ready. This document is the only manual work left: create four things in
PayPal (app, product, two plans, webhook), put seven values into Vercel, run one SQL file, and test.
The admin page **ניהול → חיבור תשלומים** (`/admin/billing`) checks every step for you — when all its
rows are green, the site is selling.

Do the whole thing once in **Sandbox** (free, fake money) and then again in **Live**. The steps are
identical; only the toggle at the top of the PayPal developer dashboard and `PAYPAL_MODE` differ.

> Prices live in `src/config/site.ts` (`PRICES`). At the time of writing: ₪99 / month, ₪990 / year.
> If the prices change there, create **new** plans in PayPal with the new price (a PayPal plan's price
> is not edited for existing subscribers) and replace the two plan ids. `/admin/billing` turns red
> when a plan's price, currency or interval does not match the site.

---

## 0. Before you start

- [ ] A PayPal **Business** account in Noa's name, verified, able to receive ILS (₪).
      In PayPal → Account Settings → Money, banks and cards → make sure **ILS** is one of the
      currencies (add it if not).
- [ ] The database update is applied: Supabase → SQL Editor → paste and run
      `supabase/migrations/20261203000000_customers_billing.sql` (safe to run twice).
- [ ] The business details in `src/config/site.ts` → `LEGAL` are filled in (name, ID number, address,
      phone). They are printed in the purchase-confirmation e-mail, which the law requires for a
      distance sale.
- [ ] Resend is working (`RESEND_API_KEY`, `RESEND_FROM_EMAIL` on a verified domain).

## 1. Create the app (gives the Client ID and Secret)

1. Open <https://developer.paypal.com/dashboard/> and sign in with the Business account.
2. Top right: switch the **Sandbox / Live** toggle to the environment you are setting up.
3. **Apps & Credentials** → **Create App**.
4. App name: `Noa Guralnik site`. Type: **Merchant**. → **Create App**.
5. On the app page copy **Client ID** → `NEXT_PUBLIC_PAYPAL_CLIENT_ID`
   and **Secret key 1** (press *Show*) → `PAYPAL_CLIENT_SECRET`.
6. Scroll to **Features** and make sure **Subscriptions** is ticked. Save.

## 2. Create the product and the two plans

PayPal UI (no code needed):

1. Go to <https://www.paypal.com/billing/plans> (Sandbox: <https://www.sandbox.paypal.com/billing/plans>),
   signed in as the Business account.
2. **Create plan** → **Create a subscription product**:
   - Product name: `ספריית השיעורים של נועה גורלניק`
   - Product type: **Digital**
   - Industry category: *Education* / *Online services* (anything fitting) → **Next**.
3. **Monthly plan**
   - Plan name: `מנוי חודשי`
   - **Fixed pricing**
   - Price: the monthly price from `src/config/site.ts`, currency **ILS**
   - Billing cycle: every **1 month**, **until cancelled** (no end)
   - **No trial period** (the 30-day trial is handled by the site, without payment details)
   - Missed billing cycles: pause after **2–3** failed payments (your choice; while PayPal is
     retrying, the customer keeps access and is e-mailed; once PayPal suspends, access closes)
   - Setup fee: none. Tax: according to the business type.
   - **Save plan** → **Turn plan on**.
   - Copy the **Plan ID** (`P-…`) → `NEXT_PUBLIC_PAYPAL_PLAN_ID_MONTHLY`.
4. **Yearly plan** — *Create plan* again, **choose the same product**:
   - Plan name: `מנוי שנתי`, price: the yearly price, **ILS**, every **1 year**, until cancelled,
     no trial. → **Save** → **Turn on**.
   - Copy the **Plan ID** → `NEXT_PUBLIC_PAYPAL_PLAN_ID_YEARLY`.

## 3. Create the webhook

1. Developer dashboard → **Apps & Credentials** → open the app from step 1.
2. Scroll to **Webhooks** → **Add Webhook**.
3. Webhook URL: `https://<the live domain>/api/webhooks/paypal`
   (exactly this path; must be `https`; the production domain, not a preview URL).
4. Event types — tick exactly these ten:

   | Event | Why |
   |---|---|
   | `BILLING.SUBSCRIPTION.ACTIVATED` | a subscription started |
   | `BILLING.SUBSCRIPTION.RE-ACTIVATED` | a suspended subscription is active again |
   | `BILLING.SUBSCRIPTION.UPDATED` | plan / billing details changed |
   | `BILLING.SUBSCRIPTION.CANCELLED` | cancelled (on the site or inside PayPal) |
   | `BILLING.SUBSCRIPTION.SUSPENDED` | PayPal gave up charging → access closes |
   | `BILLING.SUBSCRIPTION.EXPIRED` | the subscription ended |
   | `BILLING.SUBSCRIPTION.PAYMENT.FAILED` | a charge failed → customer and Noa are e-mailed |
   | `PAYMENT.SALE.COMPLETED` | every successful charge (amount goes into the billing timeline) |
   | `PAYMENT.SALE.REFUNDED` | a refund was issued |
   | `PAYMENT.SALE.REVERSED` | a charge was reversed (dispute / chargeback) |

5. **Save**. Copy the **Webhook ID** shown in the list → `PAYPAL_WEBHOOK_ID`.

## 4. Environment variables in Vercel

Vercel → the project → **Settings → Environment Variables** → add for **Production**
(names exactly as written; never put any of these in the repository):

| Name | Value |
|---|---|
| `PAYPAL_MODE` | `live` (or `sandbox` while testing) |
| `NEXT_PUBLIC_PAYPAL_CLIENT_ID` | Client ID from step 1 |
| `PAYPAL_CLIENT_SECRET` | Secret from step 1 |
| `NEXT_PUBLIC_PAYPAL_PLAN_ID_MONTHLY` | monthly Plan ID from step 2 |
| `NEXT_PUBLIC_PAYPAL_PLAN_ID_YEARLY` | yearly Plan ID from step 2 |
| `PAYPAL_WEBHOOK_ID` | Webhook ID from step 3 |
| `CRON_SECRET` | a long random string, e.g. the output of `openssl rand -hex 32` |

Already expected to exist: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `NEXT_PUBLIC_SITE_URL`
(the `https://` production origin, no trailing slash). Optional: `NOA_EMAIL` (where the admin
notices go; defaults to the contact address in `src/config/site.ts`), `UNSUBSCRIBE_SECRET`.

All five PayPal values must belong to the **same app and the same environment** as `PAYPAL_MODE`.
A Sandbox plan id with `PAYPAL_MODE=live` (or the other way round) is the most common mistake —
`/admin/billing` reports it as "PayPal does not know this plan id".

Then **Deployments → Redeploy** (environment variables only take effect on a new deployment).
The daily job is scheduled by `vercel.json` (`/api/cron/daily`, 05:00 UTC); Vercel sends
`CRON_SECRET` automatically. Check it under **Settings → Cron Jobs** after the deploy.

## 5. Check: `/admin/billing`

Sign in as an admin → **ניהול → חיבור תשלומים**. Every row must be green:

- פרטי האפליקציה · התחברות ל־PayPal — credentials present and PayPal accepts them
- תוכנית חודשית / שנתית — the plan exists, is active, and its price, currency (ILS) and interval
  equal `src/config/site.ts`; no PayPal-side trial
- Webhook — exists, points at `/api/webhooks/paypal`, subscribed to all ten events
- שירות המיילים · מפתח השרת · טבלאות החיוב · המשימה היומית

A red row names exactly what is missing (the variable name, or what does not match).
The page never shows a value of any variable.

## 6. End-to-end test script

Run it in Sandbox first (pay with a *sandbox personal account* from developer.paypal.com →
Testing Tools → Sandbox Accounts), then once in Live with a real card and a refund at the end.

| # | Do | Expect |
|---|---|---|
| 1 | Register a new account on the site with an address you can read | Welcome e-mail arrives. `/admin/users`: chip **בניסיון**, "נותרו 30 ימים" |
| 2 | Signed in, open `/packages`, choose the monthly plan, pay in the PayPal window | Success message on the page; the library opens |
| 3 | Check the inbox of the new account | "אישור הצטרפות — המנוי שלך פעיל": plan, price, next renewal date, how to cancel, 14-day right, business details |
| 4 | Check Noa's inbox | "מנויה חדשה — …" |
| 5 | `/admin/users` → open the customer | Chip **משלמת**, "מנוי חודשי · חיוב הבא <date>". Timeline: *הצטרפה למנוי באתר*, *המנוי הופעל*, *תשלום התקבל ₪…*. E-mails: welcome + confirmation, both **נשלח** |
| 6 | `/admin` (סקירה) | "משלמות עכשיו" went up by 1, MRR went up by the monthly price |
| 7 | PayPal developer dashboard → the app → Webhooks → **Webhook events** | Events show HTTP **200**. Press *Resend* on one → still 200, and **no** second row / second e-mail appears in the customer page (idempotency) |
| 8 | In the customer page press **סנכרון עכשיו** | "המצב עודכן מול PayPal"; a *מנהלת סנכרנה מול PayPal* line appears |
| 9 | As the customer: `/profile` → **ביטול המנוי** → confirm | Page says the subscription is cancelled and access stays until <date> |
| 10 | Inboxes | Customer: "המנוי שלך בוטל" with the access-until date. Noa: "ביטול מנוי — …" |
| 11 | `/admin/users` → the customer | Chip **ביטלה**, "גישה עד <date>". The explanation says why she still has access. Timeline has *ביטלה את המנוי באתר* and *המנוי בוטל* |
| 12 | The library, as the customer | Still open (paid period has not ended) |
| 13 | (Sandbox, optional) Cancel a second test subscription **inside PayPal** instead of on the site | Within a minute the customer page shows **ביטלה** — the webhook did it |
| 14 | Trigger the daily job by hand: `curl -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/daily` | JSON summary with `"ok": true`. `/admin` shows "רצה לאחרונה ב־… — הכול תקין" |
| 15 | Live only: refund the test payment in PayPal (Activity → the payment → Refund) | Timeline shows *החזר כספי −₪…*; `/admin` lists it under **דורש טיפול** |

If step 3 or 5 does not happen within a minute: open `/admin/billing` (is the webhook row green?)
and PayPal's *Webhook events* list (what HTTP status did the site answer?).
`401` = `PAYPAL_WEBHOOK_ID` does not belong to this app/environment. `500` = look at the Vercel
function log of `/api/webhooks/paypal`; PayPal retries on its own for up to 3 days, and the daily
job reconciles every active subscription against PayPal regardless.

## 7. How the site behaves (so nothing surprises you)

| Situation | Access | E-mails |
|---|---|---|
| New account | 30-day trial, no payment details | welcome; "ends soon" (5 days before); "ends tomorrow"; "ended" |
| Subscribed | open | confirmation with deal details → customer; "new subscriber" → Noa |
| Yearly plan, 14 days before renewal | open | renewal reminder (once per renewal) |
| A charge failed, PayPal still retrying | **stays open** | "payment failed — what to do" → customer; notice → Noa |
| PayPal suspended the subscription | closed until a charge succeeds | (the failure e-mail above, once per streak per month) |
| Cancelled (site or PayPal) | open until the end of the paid period, then closed by the daily job | "cancelled, access until …" → customer; notice → Noa; "ended" when the period is over |
| Refund / reversal | **unchanged** — see below | none automatically |
| Access granted by hand in the admin | open until revoked in the admin; PayPal can never revoke it | "access granted" |

**Refunds — a decision for the owner.** A refund in PayPal is recorded in the billing timeline and
listed under *דורש טיפול*, but it does not close access by itself: PayPal reports a refund per
payment, not "this customer should lose access", and a goodwill partial refund must not lock anyone
out. To end access together with a refund, also **cancel the subscription in PayPal** — the site
then closes access at the end of the paid period; for an immediate stop, cancel in PayPal and tell
the developer (or wait for the daily job after the period). If you prefer "a full refund closes
access at once", it is a small change in `src/lib/billing/webhook.ts`.

**Cancellation requests from `/cancel`.** They arrive in Noa's inbox as "בקשת ביטול מנוי — …" and are
listed under *דורש טיפול*. They must be carried out within **3 business days**: open the customer,
cancel the subscription in PayPal (Activity → the subscription → Cancel), and reply to her e-mail
with a confirmation. The row disappears from the list once the cancellation reaches the site.

## 8. Going back

Remove `NEXT_PUBLIC_PAYPAL_PLAN_ID_MONTHLY` / `_YEARLY` in Vercel and redeploy: `/packages` shows
"התשלום יופעל בקרוב" again and nobody can start a new subscription. Existing subscriptions keep
being charged by PayPal and keep working on the site (webhook + daily job) — cancel them in PayPal
if that is the intention.
