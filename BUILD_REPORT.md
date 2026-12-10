# BUILD REPORT — Fitting Room (HackTheFashion Global'26 prototype)

**Team:** Team Pangeran Benawa (solo — Abdilla Al Amin, @abditjikahuripan)
**Track:** Try-On Commerce · **Status 9 Dec 2026 ~19:30 WIB: prototype complete, Demo Mode fully working. Live try-on proxy implemented (audit F1 fix, 9 Dec), waiting for the Clothsy API key (requested 7 Dec, still not delivered).**
**NOT submitted to Devpost. No organizer contacted by this build. No money spent. No key invented.**

## What was built (all verified, see § Evidence)

Vite + vanilla JS single-page app (`prototype/`, 4 routes: Rack / Fitting Room / Lookbook / How it works), no framework, no database, no paid service.

| Feature | State |
|---|---|
| Rack — 12 garments, prices, fabrics, size charts, category filters | Done, renders in a real browser (e2e) |
| Fit Verdict Engine — deterministic, per-region ease scoring, verdicts Ideal / Slightly snug / Loose / Too snug / Too loose / Too small, per-size scores, reasons, size override | Done, 22 unit tests pass; algorithm studied in `FIT_ENGINE_STUDY.md` |
| Measurements — direct entry or height/weight estimate (always labelled as estimate) | Done |
| Outfit Builder / Lookbook — max 3 pieces, one per slot, dress replaces top+bottom, save/compare/share, localStorage | Done, e2e covers save flow |
| Cost-Per-Wear & Versatility Score — formula shown next to every number | Done |
| Credit cost shown BEFORE confirming (1 credit/garment live, 0 in Demo); budget 100/team | Done |
| Before/after slider on every result; measured latency displayed | Done |
| Demo Mode — canvas-composited simulated preview, labelled `SIMULATED PREVIEW — not a live Clothsy AI result`, latency labelled demo-only | Done, e2e covers full flow |
| Live path — `src/apiClient.js` (deterministic idempotency key per person+garment, create + 2.5 s poll, Clothsy error codes 401/402/403/413/422/429 mapped to plain language); `api/` real handlers return 503 `CLOTHSY_API_KEY_NOT_CONFIGURED` until the key is set; no key anywhere in code | Done; 503 behaviour verified by direct HTTP check |
| Consent checkbox required before any try-on (adult + rights, no minors) | Done, e2e asserts buttons disabled until ticked |
| Photos — 16 Unsplash License files (3 models, 12 garments, 1 hero), stored in repo, never hotlinked, attribution in `ATTRIBUTION.md` | Done, all 15 model/garment files verified as real JPEGs |

## Live verification (all times WIB, 9 Dec 2026)

- **Official rules** re-read live 18:48 WIB (`hackthefashion-global-26.devpost.com/rules`):
  submission closes **31 Dec 11:45 PM UTC = 1 Jan 2027 06:45 WIB**; judging 1–8 Jan;
  winners on/around 31 Jan; prizes $5,000/$3,000/$2,000; eligibility age of
  majority, no student requirement; Stage 1 pass/fail = theme fit + uses the
  Clothsy API; Stage 2 four equally weighted criteria; consent for every image,
  **no minors**; all materials in English; **"If these rules conflict with
  other materials, these rules prevail."**
- **Deadline conflict RESOLVED:** the event listing says 31 Dec 17:00 EST
  (= 1 Jan 05:00 WIB), the rules say 11:45 PM UTC (= 06:45 WIB). Per the
  rules-prevail clause the authoritative close is **06:45 WIB**. BUILD_PLAN.md
  and INTEGRATION.md were corrected from 05:00 to 06:45 WIB.
- **Clothsy docs** re-verified live 19:08–19:13 WIB (intro + errors pages):
  base `https://api.clothsyai.fabricvton.com/api/v1`; 1 credit per finished
  try-on, failures refunded; images JPEG/PNG ≤ 4 MB; poll every 2–3 s;
  resultUrl valid 24 h; 12 try-on starts/min; sync waits ~45 s; error-code
  table matches our client mapping; new accounts start with 20 free credits
  (the **hackathon key is separate — 100 try-ons per team**, per the hackathon
  materials; do not confuse the two).
- **Unsplash License** verified via multiple sources quoting the license text
  (crawls 1–3 h old, 9 Dec): irrevocable, nonexclusive, worldwide licence to
  download/copy/modify/distribute/use for free, including commercially,
  without permission or attribution; limit: no compiling photos to replicate a
  competing service. Our use (demo in a hackathon prototype, attribution given
  anyway, no resale, no competing service, no endorsement claim) is within it.
  The license does not clear trademarks/logos — which is why 8 candidate
  photos were rejected during visual check (see ATTRIBUTION.md).
- **Devpost forum thread** re-checked live 19:20 WIB — **still no organizer
  reply** to the 9 Dec ~09:58 question about the missing key.

## Self-audit — findings fixed during this build (9 Dec evening)

1. **E2E harness bug (root cause found):** `playwright-core 1.65.2` vs
   `firefox-1497` — the library sent a `legacyInterceptor` protocol field the
   old browser build does not understand, so every `browser.newPage()` failed.
   Fixed by downloading the matching browser (`firefox-1572`) with
   `npx playwright-core install firefox`. The rack test then passed in a real
   browser (screenshot `tests-e2e-shot-rack.png`).
2. **Test-server gap:** `vite preview` cannot serve the `/api/*` handlers, so the
   live-path e2e test would have seen a 404 instead of the real 503. Fixed
   with `tests/e2e-server.mjs` — serves `dist/` + the exact 503 JSON
   (verified by direct HTTP checks: `/api/account` and POST `/api/tryon` both
   return 503 `CLOTHSY_API_KEY_NOT_CONFIGURED`).
3. **How-it-works text listed stale verdict names** ("Size up / Size down
   recommended") — corrected to the engine's real verdicts.
4. **The proxy design would have failed on first use (audit F1)** — it
   forwarded relative paths and data URLs verbatim, which Clothsy rejects.
   Fixed 9 Dec: real `api/imageRefs.js` resolve/upload + real proxy
   handlers, unit-tested (see `AUDIT_FIXES.md`).
5. **Idempotency claim was false as implemented:** the client generated a
   random UUID per call, so the same person+garment retried would have been
   charged twice — while the UI claimed it never would. Fixed for real:
   `idempotencyKeyFor()` now derives a deterministic hash per
   person+garment combination (cyrb53, `idem-` + 16 hex chars); 2 new unit
   tests prove determinism, format (8–128 chars, allowed charset) and
   distinctness. Trade-off documented in code: a combination whose try-on
   ended `failed` returns the original failed record on retry.
6. **"Consenting adults" overstated** for stock models — softened to "adults"
   (we cannot verify each model's consent to try-on use; the consent
   requirement properly applies to uploaded photos).
7. **Lazy-loaded rack images were blank in full-page screenshots** (below-fold
   images not yet loaded when captured). Removed `loading="lazy"` from rack
   and fitting-room garment images — the rack is the landing page and all 12
   garments must be visible immediately.
8. **Deadline + judging dates corrected** in BUILD_PLAN.md and
   INTEGRATION.md (see above). **BUILD_PLAN §3/§5** corrected: person photos
   are stock models only per Bos's 7 Dec decision (no Bos photo).
9. **Key-prefix wording:** `clothsy_live_…` is from the 7 Dec doc read, not
   re-verified in today's docs — INTEGRATION.md now says the email itself is
   authoritative.
10. **REAL APP BUGS found by e2e (9 Dec ~19:28 WIB, fixed and re-verified
    4/4):** (a) ticking the consent checkbox never re-rendered, so both
    try-on buttons stayed disabled — a judge would have been stuck on the
    main action; (b) the full re-render on measurement-field blur replaced
    the form inputs while the shopper was typing/tabbing — focus was lost
    and a value could be silently dropped (e2e caught waist 70 vanishing;
    the verdict then scored chest only). Fix: consent still does a full
    render (it drives the buttons); measurement changes now do a targeted
    in-place refresh of the verdict block + measurements summary only
    (`refreshVerdict()` in `src/main.js`), so inputs are never replaced
    mid-typing. The e2e test now also asserts the waist is scored
    (`Waist: 4 cm ease`).

## Polish (champion standard)

- Verdict label is colour-coded by tone (Ideal green, Slightly
  snug/Loose amber, Too snug/Too loose/Too small red) — readable at a glance.
- Card hover lift + shadow, button/chip transitions, styled `:focus-visible`
  ring, accent-coloured compare slider. All verified present in the production
  build (`dist/assets/*.css`).
- Algorithm study written: `FIT_ENGINE_STUDY.md` — the Fit Verdict Engine
  step-by-step, its honest limits (fixed ease constants, length not scored,
  no drape/stretch modelling, estimator is an approximation), and the Demo
  Mode composite's limits (flat 2D overlay, no segmentation) with why the
  SIMULATED label is mandatory.

## Evidence (measured, not claimed)

- `npm run build` (from clean `dist/`): succeeds, 2.2 s, 9 modules.
- `npm test`: **32/32 pass** (22 original + 9 image resolve/upload + 1 F5
  brute-force 'Good fit' regression over 357,492 combinations; fit engine,
  catalogue integrity incl. asset-existence + JPEG-magic checks,
  idempotency-key determinism/format).
- E2E (Playwright + headless Firefox, production build, `npm run test:e2e`):
  final run 9 Dec evening — **4/4 pass, ~48 s, exit 0** (rack, full demo
  flow with waist scored, live-path clean failure, routes). The run before
  the finding-10 fix went 2/4 and caught the real bugs.
- Secret scan (9 Dec evening, excl. node_modules/dist): no real key anywhere;
  `clothsy_live` appears only as the documented format prefix in
  INTEGRATION.md and as the dummy value `clothsy_live_test` in
  `tests/imageRefs.test.mjs` (not a real key); `CLOTHSY_API_KEY` appears only as an env-var name; the
  `api.clothsyai` host appears only in the server-side proxy (`api/`) and
  tests, never in browser code; no Bos photo; no email/phone/address in
  src/index.html/public/api/docs (the author name 'Abdilla Al Amin' appears
  as attribution in src/main.js, as expected for a submission).
- 15 model+garment files + hero = 16 files, 3.1 MB, all real JPEGs.

## E2E result (final run, polished build — 9 Dec ~19:31 WIB)

**4/4 pass, 0 fail, 53.5 s, exit 0** (`npm run test:e2e`, Playwright +
headless Firefox 1572, production build, `tests/e2e-server.mjs`):

- ✔ rack renders 12 garments and the demo banner (18.7 s) — zero console/page errors.
- ✔ full demo flow (17.4 s): measurements chest 86 / waist 70 → verdict
  **Ideal, Best size M, Fit score 100/100, waist scored** → consent enables
  the buttons → simulated try-on with **SIMULATED PREVIEW** badge and
  demo-only latency → before/after slider → save to Lookbook.
- ✔ live try-on fails cleanly while the key is missing (7.9 s) — the
  key-missing message points at Demo Mode.
- ✔ how-it-works and lookbook routes render (3.6 s).

The run before this one (same build, before the fix in finding 10) went
**2/4** — that run is what caught the consent-button bug. Screenshots:
`tests-e2e-shot-rack.png` (all 12 images loaded) and
`tests-e2e-shot-result.png` (fitting room + Ideal verdict in green + slider)
— both visually checked 9 Dec evening.

## What still waits on the key

1. First live test per INTEGRATION.md §4 (~5 credits): `GET /api/account`
   confirms 100 credits; one live try-on + real latency; one bad-photo 422
   test; log all in `CREDITS_LOG.md`.
2. Generate the 6 real Demo Mode results with the live API (~6–10 credits),
   store in `public/assets/demo/`, wire `demoMode.js` to serve them.
3. Deploy to Vercel (free Hobby, no card); video 22–24 Dec; final QA 25–27
   Dec; **submit target 30 Dec 2026; hard deadline 1 Jan 2027 06:45 WIB**
   (official rules; listing says 05:00 WIB, rules prevail).
4. Devpost description must note track **Try-On Commerce** and the form's
   "Virtual Try-On Innovation" label.

## Honest limits (TIDAK YAKIN / not verified)

- The `clothsy_live_` key prefix is from the 7 Dec doc read, not re-verified
  from today's Clothsy docs (today's pages show a redacted Bearer token).
  The key email itself is authoritative when it arrives.
- The 100-credit hackathon budget comes from the hackathon materials
  (BUILD_PLAN), not from the public Clothsy docs (which say new accounts
  start with 20). `GET /account` must confirm 100 when the key arrives.
- The live path (proxy → Clothsy) has never run — no key. The client, proxy
  handlers and error mapping are verified (incl. the image resolve/upload
  unit tests); the real call, latency and result quality are not.
- Participant count was not re-checked live in this build; do not quote one.
