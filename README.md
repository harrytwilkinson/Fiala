# Fiala

*Formerly Peptide Compass.* A mobile-first web and native app to **learn about**, **accurately mix**, and **track** peptide use.

## Features

- **Library**: a searchable list of common peptides covering what people use them for, how they work in the body, how strong the evidence is, side effects, who should avoid it, how it's taken, half-life, regulatory status, storage, the sources it was checked against, and live "look up the evidence" searches of PubMed, ClinicalTrials.gov and (for approved medicines) official labels. A glossary explains the terms. Content lives in [`src/data/peptides.ts`](src/data/peptides.ts), and sources in [`src/data/sources.ts`](src/data/sources.ts).
- **Stacks & blends**: GLOW, KLOW, Wolverine (BPC-157 + TB-500), CJC-1295 + Ipamorelin and CagriSema, each with what's in it, typical vial labels, why people combine them, evidence, risks and regulatory status. Content lives in [`src/data/stacks.ts`](src/data/stacks.ts); stacks can be logged and scheduled like peptides.
- **Reconstitution & syringe converter**: a general unit converter that isn't tied to any compound and never suggests a dose. Enter the mg in the vial, the mL of bacteriostatic water and the prescribed dose (mcg or mg). It shows the concentration, how many units to draw on a U-100 insulin syringe (with a syringe picture), and doses per vial. It also warns when a dose won't fit the syringe, is too small to measure, or falls between markings. A reverse helper tells you how much water to add so each dose lands on a round number of units. A **blend mode** handles vials holding several peptides: enter each one's amount and the prescribed dose of one, and it shows the units to draw and how much of every peptide that draw contains.
- **Vial guides** (`#/guides`, and static pages at `/vial-guides/<peptide>-<mg>mg/`): one guide per peptide and common vial size ([`src/data/vialGuides.ts`](src/data/vialGuides.ts)). Each has a live syringe for the reader's own dose, a mixing table (water → strength → what 1 and 10 units hold), how long the vial lasts at a chosen frequency, mixing steps and the peptide's route, half-life and storage. Like the converter, it never suggests a dose. The static pages carry a small inline simulator so they work straight from search. Store builds leave the guides out.
- **First-run walkthrough**: five short cards introduce the library, converter and tracker, explain that data stays on the device, and ask the user to acknowledge that the app is not medical advice. It can be replayed from Settings.
- **Today**: the home screen lists today's scheduled doses with a one-tap "Log" button, vials that need attention, and what's coming up this week.
- **Dose log**: log the peptide, dose (mcg, mg or syringe units), the vial it came from, injection site, time and notes. It reminds you which site you used last so you can rotate, and exports to CSV.
- **Body**: log weight (kg, lb or stone & lb) and waist, see latest and recent change, and a weight chart over 1, 3, 6 months or all time, with optional ticks marking doses of a chosen peptide.
- **Side effects**: a journal of symptoms with severity, time and possibly-related peptide, plus a 30-day summary; a severe entry prompts the user to contact a clinician.
- **Injection-site map**: when logging a dose, tap the site on a front/back body outline; sites used in the last 3 days and last week are highlighted to help rotation.
- **Vial inventory**: record each mixed vial (amount, water, date mixed, discard-after days). Remaining peptide and doses left are worked out from the doses logged against it, with warnings when a vial is running low or past its discard date. The converter can save its result straight to a vial.
- **Schedules and reminders**: weekly ("Mon, Thu") or every-N-days routines with a time, start and end date. "Add to calendar" downloads an `.ics` file, so the phone's own calendar gives recurring reminders even when the app is closed, with no server needed.
- **News**: a feed of new PubMed studies, ClinicalTrials.gov trial updates and FDA announcements that mention peptides in the library, plus Fiala's own posts. Each item is labelled (e.g. "Randomised trial", "Lab or animal study", "Recruiting · Phase 3") and tagged with its peptides. Follow peptides to see their news first; each library page shows its latest research. The last feed is saved for offline use.
- **Search-friendly library pages**: every peptide also has a plain web page at `getfiala.com/peptides/<id>/` (plus an index at `/peptides/`, `sitemap.xml` and `robots.txt`) so search engines can find the library; the app itself uses `#/` addresses, which they don't index. The pages are the app's own screens and stylesheet rendered to plain HTML ([`src/site/pages.tsx`](src/site/pages.tsx)), written after each build by [`scripts/build-pages.ts`](scripts/build-pages.ts), so a design change in the app changes the website too. They read fine without JavaScript; [`src/site/site.ts`](src/site/site.ts) adds the search, the spinning dial and the vial simulator. They include the peptide's latest news and link into the app. Store builds leave them out. Each library entry in the app has a **Share** button for its page.
- **Backup & restore**: save every dose, vial, schedule, measurement, side-effect note, cycle plan and dose-step plan, plus units, currency, theme and followed peptides, to one JSON file (via the phone's share sheet where supported, otherwise a download), and restore it on any device. Restores show a preview first, then either merge (keeping existing records) or replace everything. Damaged records are skipped. The home screen nudges you if you haven't backed up in 30 days, and the app requests persistent storage.
- **How the library is checked**: `library-checks.html` says how entries are written, what "checked" means and what hasn't been reviewed. Every entry has a month in [`src/data/checked.ts`](src/data/checked.ts) and at least one link in [`src/data/sources.ts`](src/data/sources.ts); a new entry needs both, once its main facts have been compared with those sources.
- **Privacy policy and support pages**: pages at `privacy.html`, `support.html` and `terms.html` (also used as the App Store / Play URLs), with their wording in [`src/site/help`](src/site/help), linked from the home screen, walkthrough and backup screen, and available offline.
- All tracking data stays on the device (localStorage). Data saved before the rename (under `peptide-compass:*` keys) is moved to `fiala:*` automatically, and old backup files still restore.
- **Native iOS & Android apps** (Capacitor): real dose-reminder notifications, native share sheet for backups and exports, native icons and splash screens, and a store build with the plain converter but none of the tools tied to named drugs. See [NATIVE.md](NATIVE.md).
- **Installable and offline-ready**: add it to a phone's home screen as "Fiala" and it runs full-screen like a native app. After the first visit it works without a connection (`public/manifest.webmanifest`, `public/sw.js`).

## Converter math

```
concentration (mg/mL) = vial mg ÷ water mL
dose volume (mL)      = dose mg ÷ concentration
syringe units         = dose volume × 100   (U-100: 100 units = 1 mL)
```

## News feed

`scripts/build-news.ts` (`npm run news`) writes `public/news.json`. It searches each source for every library peptide (search terms come from names and aliases; overly broad aliases are excluded in `src/lib/newsBuild.ts`), merges the results with the currently published feed at getfiala.com, and trims old items. A source that is down for a night is skipped, so the feed never empties. The deploy workflow runs it every night at 05:17 UTC and on every push to `main`.

**Writing a Fiala post:** add an entry to [`news/posts.json`](news/posts.json) and merge it to `main`:

```json
{ "id": "short-unique-slug", "date": "2026-10-05", "title": "Headline", "summary": "Plain text.", "url": "https://optional-link", "peptides": ["bpc-157"] }
```

Delete an entry to remove the post. GitHub pauses scheduled workflows after 60 days without any commits; if the feed stops updating, re-enable the workflow from the **Actions** tab.

## Fiala Plus

A one-off upgrade that adds a **clinician report** (print or save as PDF), **insights** (adherence, streaks, missed days, side effects after dose changes), **level curves** (estimated rise and fall from each peptide's half-life), a **cycle planner**, **dose steps** (where you are on a product's US label schedule) and **spend tracking** (monthly spend and cost per dose from vial costs). Everything else stays free. Plus pages live under `#/plus`. On the website anyone can try Plus free for 14 days (`startTrial` in [`src/lib/plus.ts`](src/lib/plus.ts)): it starts when they ask for it, needs no card, is remembered on the device, and isn't offered in the phone apps.

How unlocking works:

1. The buyer pays on a **Stripe Payment Link** (`PLUS_OFFERS` in [`src/lib/site.ts`](src/lib/site.ts)), whose "After payment" redirect is `https://getfiala.com/#/plus?session_id={CHECKOUT_SESSION_ID}`.
2. The app sends that session id to the **unlock service** ([`worker/`](worker/), a Cloudflare Worker at `plus.getfiala.com`). It asks Stripe whether the session is paid and came from a Fiala Plus Payment Link (ids in [`worker/wrangler.toml`](worker/wrangler.toml)), then returns an **unlock code** signed with Ed25519 ([`src/lib/plusToken.ts`](src/lib/plusToken.ts)). It stores nothing.
3. The app checks the code against the public key built into it and keeps Plus unlocked offline. Buyers can copy or email the code to unlock other devices. To re-issue a lost code, find the Checkout session (`cs_…`) in Stripe and send the buyer `https://getfiala.com/#/plus?session_id=cs_…`.

Setup (repository **Settings → Secrets and variables → Actions**):

| Secret | What |
| --- | --- |
| `PLUS_SIGNING_SECRET` | A long random password (32+ characters). Only the worker uses it, to sign codes. The app checks them with the public half, `PLUS_KEY` in [`src/lib/site.ts`](src/lib/site.ts); the worker's workflow stops if the two don't match. Never change it, or existing codes stop working. |
| `STRIPE_SECRET_KEY` | Stripe **restricted** key with Checkout Sessions: Read |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | To deploy the worker ([`.github/workflows/worker.yml`](.github/workflows/worker.yml)) |

To change the price: create a new Payment Link in Stripe with the same redirect, add it and its `plink_…` id to `PLUS_OFFERS`, and add the id to `worker/wrangler.toml` (keep the old ids). An offer with an `until` date hands over to the next one by itself.

Plus shows as "coming soon" while the checkout URL or `PLUS_KEY` is empty. Terms of sale: `src/site/help/terms.html`.

## Visit stats and link previews

- **Visit stats:** set `ANALYTICS_TOKEN` in [`src/lib/site.ts`](src/lib/site.ts) to a Cloudflare Web Analytics site token. This adds cookie-free page counts to the website and its static pages, but never to the native apps. Leave it empty to turn them off. The privacy policy mentions them only while they're on.
- **Link previews:** shared links show `public/og-image.png` (1200×630). Its layout is in [`scripts/og-image.html`](scripts/og-image.html), and `scripts/icons.cjs` turns it into the picture.

## Tip jar

Set `SUPPORT_URL` in [`src/lib/site.ts`](src/lib/site.ts) (e.g. a Ko-fi page) to show "Support Fiala ♥" links on the home screen (website only, not the native apps) and on the library pages. Leave it empty to hide them.

## Development

```bash
npm install
npm run dev        # start the dev server
npm test           # unit tests (converter math, vials, schedules, backup, news, library data)
npm run news       # fetch the news feed into public/news.json
npm run build      # typecheck + production build to dist/
npm run native:sync        # build and copy into the iOS/Android projects (see NATIVE.md)
npm run native:sync:store  # the app store version: plain converter, no vial guides, blends, dose steps or Fiala Plus
```

Stack: React 19, TypeScript, Vite and Vitest, with no backend; Capacitor 8 for the native apps.

## Deployment

Every push to `main` runs the tests, builds the app and publishes it to GitHub Pages via
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):

**https://getfiala.com/** (custom domain; `harrytwilkinson.github.io/Fiala/` redirects there)

The custom domain is set in **Settings → Pages → Custom domain** (an Actions-deployed site needs no `CNAME` file), with DNS at Cloudflare pointing to GitHub Pages. Saved data is per website address, so data from the old github.io address doesn't carry over: back it up there and restore it on getfiala.com.

One-time setup: in the repo go to **Settings → Pages → Build and deployment → Source** and pick **GitHub Actions**.
Pull requests run the tests and build via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Copyright

Copyright © 2026 Harry Taylor Wilkinson. All rights reserved. The code is public for transparency, but it is not open source: see [LICENSE](LICENSE). No part of Fiala may be copied, reused or redistributed without written permission.

## Disclaimer

Fiala is for education and personal record-keeping only and is not medical advice. Many peptides are not approved for human use. Talk to a qualified healthcare professional before using any peptide.
