# HackTheFashion Global'26 — BUILD PLAN
**Team:** Team Pangeran Benawa (solo — Abdilla Al Amin, @abditjikahuripan)
**Devpost:** https://hackthefashion-global-26.devpost.com/
**Project:** AI Virtual Try-On Web Prototype
**Status:** Registered on Devpost (132 participants at registration). Clothsy API key requested via Google Form — expected by email within 24h of 7 Dec ~19:57 WIB; key check scheduled 8 Dec 20:00 WIB.
**Prepared:** 7 Dec 2026 (build prep — NO code calling the Clothsy API written yet, key not received).

---

## 1. Rules & submission requirements (verified from the Devpost page, read 7 Dec 2026)

### Key facts — CURRENT edition (do not confuse with the old Nov edition)
- **Event:** 8–31 Dec 2026. Submissions open **8 Dec 12:00 WIB**, close **1 Jan 2027 06:45 WIB** (31 Dec 11:45 PM UTC, per the official rules — the rules state they prevail over other materials, and the event listing says 31 Dec 17:00 EST / 05:00 WIB; the rules time is authoritative).
- **Judging:** 1–8 Jan 2027 (official rules page, re-read live 9 Dec 18:48 WIB). **Winners announced on or around 31 Jan 2027.**
- **Prizes:** $10,000 total — Winner $5,000 / 1st Runner-up $3,000 / 2nd Runner-up $2,000 (cash + swag). Featured showcases for winners.
- **API credits:** 100 try-ons per team, free. Key emailed within 24h of the Google Form request; no account needed.
- **Eligibility (main page text):** "Open to individuals and teams worldwide, with no purchase necessary." No student-only restriction appears on the current edition's main page.
- **⚠️ OLD EDITION WARNING:** An earlier HackTheFashion edition ran 6–25 Nov 2026 (FabricVTON, $45,000, students-only, submissions closed 25 Nov). Aggregator pages (LaunchPanda, AINave, Techsnap, HackathonRadar) mostly describe THAT edition — its dates ($45k, students-only, winners 21 Jan 2027) do NOT apply to this edition. Ignore them.

### Tracks (Devpost page)
1. **Try-On Commerce** — product-page try-on, shoppable lookbooks, fit & size guidance that cuts returns.
2. **Styling & Wardrobe** — agentic outfit planners, capsule wardrobes, "wear what you already own".
3. **Fashion for Everyone** — inclusive sizing, adaptive clothing, resale & rental.
- Ideas that don't fit neatly are welcome: pick the closest track and explain why in the description.
- **⚠️ TRACK NAME MISMATCH TO RECONCILE AT SUBMISSION:** the Clothsy Google Form was filled with track "Virtual Try-On Innovation" — that name does NOT appear among the three Devpost tracks. Our prototype is commerce-first, so the Devpost submission will use **Try-On Commerce** and the description will note the form's track label. Do not invent a fourth track.

### What to submit (Devpost)
1. **Code repository URL** — source, assets, setup instructions. Public (with licence) or private shared with support@fabricvton.com.
2. **Text description** — features, functionality, track chosen, shopper/retail value.
3. **Screenshots** of the working project.
4. **Demo video 1–3 minutes** (public on YouTube preferred, or Vimeo) — must explain how the Clothsy API was used, show the project running on its target device, no third-party trademarks or copyrighted music without permission. **Judges may not watch past 3 minutes.**
5. **Testing access** — a link or build, plus login details if private.
6. A team representative to submit. A short exit interview if you win.

### Judging criteria — PARTLY VERIFIED, weights NOT found
- The Devpost page lists judge **Aaditya Singhal (CEO of ClothsyAI)** with the criterion **"Tryon result — The latency and accuracy of tryon"**. That is the only judging criterion visible on the main page.
- **No percentage weights were found** on the main page or via search. The official rules page (`/rules`) could not be retrieved by text fetch — **the parent agent must verify the rules page in the browser** for (a) exact judging weights, (b) eligibility wording, (c) any extra submission rules.
- Design implication regardless of weights: **latency and accuracy of the try-on are explicitly judged** → the app must show measured latency per try-on, use good-quality input photos, and the video must show real results.
- The page also stresses: **"Go beyond a thin wrapper around one API call. Show us a complete experience that a first-time user understands in seconds."** A bare try-on button will not win.
- Image rules: only try on photos of people who gave consent; **no images of minors**; nothing meant to deceive, harass, or produce explicit content.

### Quality bar (reference, old edition — for ambition only)
- The Nov edition produced entries like AtelierVTON AI (TPS cloth warper, anthropometric fit engine, agentic lookbook stylist). That was a different edition, but it shows what a top entry looks like: **try-on + deterministic fit logic + styling, not just one API call.** Our design follows the same shape, scaled to 3 weeks and 100 credits.

---

## 2. Clothsy AI try-on API (verified from official docs, read 7 Dec 2026)

Docs: https://clothsyai.fabricvton.com/docs/api/ (quickstart, SDK, endpoints, examples)

### Endpoints (base `https://api.clothsyai.fabricvton.com/api/v1`)
| Endpoint | Method | Purpose |
|---|---|---|
| `/images` | POST | Upload JPEG/PNG ≤ 4 MB → `{ id, expiresAt }`. **Uploading is free.** Image id valid **24 hours**. |
| `/tryons` | POST | Start async try-on → `202 { id, status: "pending", pollUrl }`. Poll `GET /tryons/{id}` every 2–3 s until `success` / `failed`. |
| `/tryons/sync` | POST | Blocking call, waits up to ~45 s, usually returns the finished image directly; returns 202 + id if not done yet. |
| `/tryons/{id}` | GET | `{ id, status, resultUrl, message? }` — status `pending` / `success` / `failed`. |
| `/account` | GET | Credits remaining. |

### Auth & headers
- `Authorization: Bearer <API key>` (key starts `clothsy_live_…`; hackathon key arrives by email).
- `Idempotency-Key` **required** on POST /tryons: 8–128 chars (letters, digits, `_`, `-`); a deterministic hash per unique person+garment (see `src/apiClient.js` `idempotencyKeyFor`). Reusing a key returns the original try-on — never charges twice.
- `Content-Type: application/json`.
- **Server only:** the key must NEVER be in browser JavaScript, a mobile app, or a public repo. Use a server-side proxy.

### Request body (POST /tryons)
- Exactly one of `personImageUrl` (HTTPS URL of one adult, ideally full-length, facing camera) or `personImageId` (from POST /images, uploaded by this account in last 24h). Same choice for garment: `garmentImageUrl` or `garmentImageId`. Mixing is allowed (uploaded person photo + garment URL is the most common pairing).
- `title` (optional, ≤120 chars, e.g. "Cropped denim jacket") — tells the engine what garment it is placing; improves fit/placement.
- `consent` (boolean, **required, must be `true`**) — confirms the person is an adult who agreed and that you have rights to both images.
- Image URL rules: HTTPS default port, returns the image itself with HTTP 200 (**redirects are NOT followed**), responds within 12 s, JPEG/PNG ≤ 4 MB.

### Cost, limits, errors
- **1 credit per finished try-on. Failures refund automatically** — you only pay for results.
- Rate limit: **12 try-ons started per minute** per account.
- `resultUrl` is a JPEG/PNG for an `<img>` tag, **valid 24 hours** — download and store it yourself if you need it longer.
- Sync endpoint: usually well under 30 s.
- Error codes: 400 `MISSING_IDEMPOTENCY_KEY` / `INVALID_IMAGE_URL` / `IMAGE_DOWNLOAD_FAILED` / `UNSUPPORTED_IMAGE` / `INVALID_IMAGE_ID`; 401 `INVALID_API_KEY`; 402 `INSUFFICIENT_CREDITS`; 403 `CONSENT_REQUIRED`; 413 `IMAGE_TOO_LARGE`; 422 `PERSON_PHOTO_REJECTED` (photo doesn't clearly show exactly one adult) / `IMAGE_REJECTED` / `GARMENT_REJECTED`; 429 `RATE_LIMITED`; 500/502/503 retryable (same Idempotency-Key).
- TypeScript SDK: `npm install clothsy-ai` (Node 18+, no dependencies; also Deno/Bun/edge). Wraps the HTTP API with idempotency keys, retries (1s/2s/4s on 429/500/502/503), and polling (`tryons.run()` = create + wait; `tryons.waitFor()`; `account.credits()`).
- Official full examples exist for Node.js (Express), Python (Flask), and Next.js — same two server routes (`POST /tryon`, `GET /tryon/:id`) + browser polling.

### Verified vs still needs the key
- ✅ Verified from docs (no key needed): all endpoints, request/response shapes, auth, idempotency, credits, rate limits, error codes, SDK usage, example server patterns.
- ⏳ Needs the key (test on 8 Dec, first thing): a real live try-on call; measured end-to-end latency; actual `resultUrl` format/expiry; credit balance (`GET /account` should show 100); error behaviour on a bad photo; how good the result looks on our sample photos.
- ⚠️ Note: the quickstart says new platform accounts start with 20 free credits — the hackathon key is separate (100 try-ons, emailed). Do NOT create a platform account or pay for anything; use only the emailed hackathon key.

---

## 3. Prototype design — "AI Virtual Try-On Web Prototype"

### Concept (one line)
**A shoppable fitting room, not a demo button:** upload your photo once, try on a curated rack of garments, get a deterministic fit verdict + size recommendation for each, save complete looks, and see what each outfit costs you per wear — so buying online feels as confident as the store fitting room.

### Track: Try-On Commerce
(primary; the lookbook/sustainability features borrow from Styling & Wardrobe and Fashion for Everyone, and the description will say so.)

### Differentiating features (beyond a thin API wrapper)
1. **Fit Verdict Engine (deterministic, zero API cost)** — the signature feature. For each garment the shopper enters (or picks) height/weight/body-type once; the app combines the garment's size-chart data (chest/waist/hips/length per size, supplied in our catalogue) with the shopper's measurements into a per-region fit score and a verdict: `Ideal` / `Slightly snug` / `Loose` / `Size up/down recommended`, with reasons. This is the same deterministic-engine pattern as our Jira triage engine — measurable, explainable, and it directly serves the track's "fit and size guidance that cuts returns" goal. Judges can verify it without spending a credit.
2. **Outfit Builder / Lookbook (multi-garment chaining)** — try on a top, then use that result as the person photo for the next garment (bottom, then outerwear) to build a complete look; save looks to a lookbook, compare two looks side by side, share a look. Each garment in a look costs 1 credit (a 3-piece look = 3 credits) — the UI shows the credit cost before confirming, so the 100-credit budget is spent deliberately.
3. **Cost-Per-Wear & Versatility Score (deterministic)** — each garment gets a cost-per-wear estimate (price ÷ expected wears, from a simple honest formula shown in the UI) and a versatility score (in how many saved looks it appears). This gives the shopper a reason to buy *less but better* — a sustainability angle that is real, computed, and explainable, not a slogan.
4. **Demo Mode (protects the credit budget for judges)** — the deployed app ships with 6 pre-generated try-on results (made during build, stored as images). **Note (9 Dec 2026, audit F17): as built, Demo Mode is a clearly-labelled canvas simulation, not pre-generated images — the 6 real pre-generated results are a later step once the Clothsy key arrives (see INTEGRATION.md §5).** Judges can click through the full experience — including fit verdicts and lookbook — without spending a single credit; a clearly-labelled "Live try-on" path uses the real API. Without this, judges testing the app could burn the 100 credits before the demo video is even watched.
5. **Latency shown live** — every try-on displays its measured generation time ("generated in 23 s"), because latency is an explicitly judged criterion. Before/after slider on every result; "AI-generated try-on" caption on results (as the docs recommend).

### Pages / structure (web app, mobile-friendly)
1. **Home / Rack** — curated garment rack (12 garments across tops, bottoms, dresses, outerwear) with price, sizes, fabric; filter by category.
2. **Fitting Room** — upload/take shopper photo (or pick a sample model) → pick garment → consent checkbox → try on → progress + live latency → result with before/after slider + fit verdict + size recommendation + cost-per-wear.
3. **Lookbook** — saved looks, side-by-side compare, outfit chaining (add another garment to this look).
4. **How it works / About** — explains the Clothsy API use, the fit engine, credit budget, and consent/responsible-use note.

### Tech stack — free, no card
- **Frontend:** Vite + vanilla JS (or plain HTML/CSS/JS) — static, fast, no build-server lock-in. Repo: public GitHub, MIT licence.
- **Backend (required — key must stay server-side):** Vercel Serverless Functions (Hobby/free tier, no card) running Node + `clothsy-ai` SDK; `CLOTHSY_API_KEY` as an env var. Two routes only: `POST /api/tryon` (upload photo → create try-on → return id) and `GET /api/tryon/:id` (poll status/resultUrl) — the exact pattern from Clothsy's official examples.
- **Hosting:** Vercel (frontend + functions in one project, free). Fallback: Netlify Functions or Cloudflare Workers — same pattern, also free without a card.
- **Garment & model photos:** openly licensed stock (Unsplash/Pexels) downloaded into `public/assets/` — never hotlink (URLs must return 200 with no redirects, per API rules). Person photos: adult stock models only — no photo of the team member. No minors, ever.
- **No other paid services.** No database — lookbook lives in the browser (localStorage) for the demo; result images are downloaded from `resultUrl` promptly (they expire in 24 h).

### Credit budget (100 total — spend deliberately)
| Use | Credits |
|---|---|
| First live test + latency measurement (8 Dec) | ~5 |
| Dev & QA of the flow (9–18 Dec) | ~30 |
| 6 pre-generated Demo Mode results | ~6–10 |
| Video shoot takes (22–24 Dec) | ~10 |
| Buffer for judges' live testing + fixes | ~30 |
| Reserve (do not touch unless needed) | ~15 |
- Rule: never run a try-on twice for the same person+garment (idempotency key per unique combination; cache results by hash). Every try-on is logged (date, garment, result, latency) in `CREDITS_LOG.md` in the repo.

---

## 4. Build schedule (8–31 Dec 2026)

| Dates | Work | Done when |
|---|---|---|
| **8 Dec** | Key check (20:00 WIB cron) → the moment the key lands: first live try-on via curl + SDK; measure latency; `GET /account` confirms 100 credits; test one bad photo (error path). | First real result image saved + latency number recorded. |
| **9–10 Dec** | Scaffold repo (Vite + Vercel functions), proxy routes, deploy "hello" build to Vercel; garment catalogue (12 items, size charts, prices) + photo assets in repo. | Deployed URL live; proxy returns a try-on id end-to-end. |
| **11–14 Dec** | Core fitting-room flow: photo upload → garment pick → consent → poll → result + before/after slider + latency display. Demo Mode with placeholder results. | A stranger can complete a try-on in under a minute unaided. |
| **15–18 Dec** | Differentiators: Fit Verdict Engine (size charts + measurements → verdict + recommendation), Outfit Builder/chaining, Cost-Per-Wear + Versatility Score, Lookbook (localStorage). | All 3 differentiating features working on the live build. |
| **19–21 Dec** | Generate the 6 Demo Mode results (real API), polish UI, mobile check, credit-budget audit vs plan. | Demo Mode fully pre-generated; credits used ≤ 50. |
| **22–24 Dec** | Video: script (EN narration, same voice pattern as Codegeist video), record 1–3 min demo, edit, captions; screenshots for Devpost. | Video on YouTube (Public), captions on, link verified. |
| **25–27 Dec** | Final QA: fresh-device test, README + setup instructions, Devpost description draft (track = Try-On Commerce, note the form's "Virtual Try-On Innovation" label), testing-access link check. | Everything a judge needs works from the public link alone. |
| **28–30 Dec** | **Submit on Devpost (target 30 Dec).** Verify the submitted page shows title, video, description, repo link, screenshots. | Submission confirmed on Devpost. |
| **31 Dec–1 Jan** | Buffer only. Deadline 1 Jan 06:45 WIB (official rules; the event listing says 05:00 WIB — the rules prevail). | — |

### Dependencies / blockers
- **Clothsy key** (expected ≤24 h from 7 Dec 19:57 WIB; checked 8 Dec 20:00 WIB). If it hasn't arrived by 9 Dec morning: email support@fabricvton.com and re-check spam; do NOT pay for credits.
- **Rules page verification** (parent agent, browser): exact judging weights + eligibility wording — needed before the description is finalised.
- **Photos:** need consented adult person photos (stock models only, decided 7 Dec); garment photos must be downloadable, licence-clean, and served from our own host (no redirects).
- **No spending:** every service above is free without a card. If any step asks for a card, STOP and report.

---

## 5. Open questions (for the parent agent / Abdi)
1. Rules page: judging weights + eligibility wording (browser check needed — text fetch could not retrieve `/rules`).
2. Track label: form said "Virtual Try-On Innovation", Devpost tracks are Try-On Commerce / Styling & Wardrobe / Fashion for Everyone — confirm Try-On Commerce for the submission.
3. Person photo for the demo: ANSWERED 7 Dec 2026 — stock models only, no photo of the team member. The prototype uses 3 adult stock models (Maya, Daniel, Theo).
4. Reddit sprint decision (from the fast-prize options) is still open — independent of this build; if Abdi picks the Reddit sprint, this schedule slips and must be re-planned.
