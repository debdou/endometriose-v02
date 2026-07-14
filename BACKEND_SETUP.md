# Setup guide · Endometriosis Reset Method

## The funnel, at a glance

```
booking.html  ──►  Cal.com embed (inline on the page)
                   │
                   ├─ user picks a time
                   ├─ Cal.com asks the intake questions (name, email, story, etc.)
                   ├─ Cal.com presents Stripe for the €10 deposit
                   └─ on payment success:
                      ├─ Cal.com creates a Google Calendar event
                      ├─ Cal.com generates a Google Meet link
                      └─ Cal.com sends confirmation emails to both parties
                         (with the .ics invite + Meet link)
```

All the moving parts (calendar, intake form, Stripe payment, confirmation email, Google Meet link, .ics file) happen **inside Cal.com**. The site is essentially static + one trivial config endpoint.

---

## 0 · Prerequisites

- Cal.com account · https://cal.com (the one Débora created with `info@endometriosisresetmethod.com`)
- Stripe account · https://dashboard.stripe.com (test mode is fine to start)
- Google account with Calendar access (Débora's)
- Vercel account for hosting · https://vercel.com (free Hobby tier is plenty)

There is **no Resend account, no email DNS records, no `STRIPE_SECRET_KEY` env var, no webhook endpoint to configure**. Cal.com owns all of that.

---

## 1 · Cal.com configuration (this is the only real setup work)

### 1a · Connect Google Calendar
Cal.com → **Apps** → **Google Calendar** → connect with Débora's Google account.

What this gives you: every confirmed booking automatically creates an event in her Google Calendar **and** generates a Google Meet link that gets included in the confirmation emails to both parties.

### 1b · Connect Stripe
Cal.com → **Apps** → **Stripe** → connect with Débora's Stripe account.

What this gives you: Cal.com can require payment before confirming a booking. The card / Apple Pay / Google Pay flow is handled inside Cal.com. Stripe payouts settle to whatever bank account Débora has set up in her Stripe dashboard (e.g. her Wise EUR IBAN).

### 1c · Create the event type
Cal.com → **Event Types** → **+ New**.

- **Title:** `Discovery call`
- **URL slug:** `discovery-call` (so the full link is `cal.com/{her-username}/discovery-call`)
- **Duration:** `15 min`
- **Location:** Google Meet (default once Calendar is connected)
- **Description:** "A gentle fifteen-minute video conversation with Débora. No pressure, no script. Just space to talk about where your body is."

### 1d · Add Booking Questions (intake form)
Event Type → **Advanced** → **Booking Questions** → add custom questions matching the previous custom form:

| Identifier | Label | Type | Required |
|---|---|---|---|
| `country` | Country | Short text | No |
| `diagnosed` | Have you been diagnosed? | Dropdown (4 options) | No |
| `years` | How long have you lived with the symptoms? | Dropdown (5 options) | No |
| `story` | What's been going on? | Long text | No |

The first two default questions (name + email) come for free.

### 1e · Attach the €10 deposit
Event Type → **Apps** → **Stripe** → toggle on → set price to **€10 EUR** → save.

This adds a payment step that the booker walks through *after* picking a time and answering the intake questions. Cal.com only confirms the booking once Stripe captures the payment.

### 1f · Get the Cal.com link
Once everything above is configured, the booking URL is `cal.com/{her-username}/discovery-call`. The part after `cal.com/` is what we plug into the `CAL_LINK` env var below.

> **Cal.com login note:** Débora's account is currently locked from too many password-reset attempts. The site will run with the placeholder `CAL_LINK` until she regains access; the moment her real link is filled in (env var update on Vercel → redeploy), the embed switches to her real calendar with zero code changes.

---

## 2 · Site env vars

Only three vars matter:

```
SITE_URL=https://endometriosisresetmethod.com
CAL_LINK=deboradourado/discovery-call     ← Débora's real username/slug
DISCOVERY_CALL_PRICE_EUR=10                ← what the site SHOWS next to the embed
DISCOVERY_CALL_LENGTH_MIN=30
```

The price and length are display-only. They just feed the small price label on the booking page. The real price/length is whatever you configured inside Cal.com (§ 1c, § 1e).

---

## 3 · Deploy to Vercel

```bash
npm install -g vercel
cd "Deborah Web"
vercel login
vercel link            # link the directory to a new project
vercel deploy --prod
```

In the Vercel dashboard:
1. **Settings → Environment Variables** · add the four vars from `.env.example`.
2. **Settings → Domains** · add `endometriosisresetmethod.com` and `www.endometriosisresetmethod.com`.
3. Re-deploy.

---

## 4 · Local development

```bash
cd "Deborah Web"
npm install
cp .env.example .env.local      # only need to set CAL_LINK
npm run dev                      # vercel dev on http://localhost:3000
```

To preview the booking page without hitting `/api/config`, append `?mock=1`:

```
http://localhost:3000/booking.html?mock=1
```

That uses the fallback Cal link defined in `js/booking.js`.

Type-check the backend:

```bash
npm run typecheck
```

---

## 5 · Smoke test

After everything's deployed:

1. Visit `https://endometriosisresetmethod.com/booking.html`.
2. The Cal.com embed loads inline.
3. Pick a time → fill the intake form → enter Stripe test card `4242 4242 4242 4242` (any future expiry, any CVC).
4. Cal.com confirms the booking.
5. Within ~10 seconds, both inboxes (the client's and Débora's) receive a confirmation email from Cal.com containing:
   - The chosen time
   - An .ics calendar invite
   - A Google Meet link
6. Débora's Google Calendar shows the new event.

If anything fails, check Cal.com → **Bookings** for the booking record and Cal.com → **Logs** for delivery state.

---

## 6 · Going live

Inside Cal.com → **Apps** → **Stripe** → switch from test mode to live (you'll re-authorize Stripe to connect the live account). Live payouts route to whatever bank account is configured on the Stripe side (e.g. Débora's Wise EUR IBAN).

---

## File map

```
api/
├─ config.ts                  GET · returns { calLink, priceLabel, callLengthLabel }
└─ _lib/
   ├─ env.ts                  env loader (4 keys total)
   └─ types.ts                SiteConfig type

js/
├─ booking.js                 loads the Cal.com embed on booking.html
└─ main.js                    site-wide cursor / scroll / animations

booking.html                  Cal.com embed inline (no custom form)
booking-confirmed.html        optional branded thank-you (Cal.com can redirect here)
booking-canceled.html         optional branded cancellation page

index.html, terms.html        unchanged

vercel.json                   Vercel config (rewrites, headers)
package.json                  Just devDeps · TypeScript + Vercel CLI (no Stripe SDK, no Resend SDK)
.env.example                  4 vars · SITE_URL, CAL_LINK, price, length
```
