# AUDIT_FIXES.md — fixing all audit findings F1–F18

> **Update 10 Des 2026:** repo publik sudah terbit di https://github.com/abditjikahuripan/fitting-room (commit b2e117a, 9 Des) — pernyataan "no public repo yet" di bawah ini adalah keadaan saat perbaikan (9 Des), bukan keadaan sekarang.

**Audit:** `AUDIT.md`, independent audit completed 9 Dec 2026 ~19:45 WIB —
verdict **PERLU PERBAIKAN** (1 Medium + 17 Small).
**Fixes:** 9 Dec 2026 evening, by the fixer (per Bos: "kalo ada yg harus
direvisi langsung gas", and "revisi dengan CERMAT — jangan sampai ada yang
tertinggal").

## Checklist — all 18 findings fixed, none outstanding

| # | Finding | Status |
|---|---|---|
| F1 | Live path would fail (relative paths / data URLs forwarded verbatim) + false "fully built / wired" claims | ✅ FIXED — real proxy + honest wording |
| F2 | 3 garment photos with readable brand labels | ✅ FIXED — labels inpainted, visually verified |
| F3 | scarlet-gown model looked young/borderline | ✅ FIXED — replaced with clearly-adult model |
| F4 | Loose-score floor at +14 over (wrong, it is +10) | ✅ FIXED |
| F5 | 'Good fit' verdict is dead code (0 of 357,492 combos) | ✅ FIXED + brute-force regression test |
| F6 | Live badge has no 'ready' branch | ✅ FIXED |
| F7 | Header notice static regardless of liveStatus | ✅ FIXED — conditional on liveStatus |
| F8 | Secret-scan claim false (author name is in src/) | ✅ FIXED — claim corrected |
| F9 | INTEGRATION.md §3 checklist self-contradictory | ✅ FIXED — real key-pattern check |
| F10 | Test comment wrong (waist ease 25, should be 33) | ✅ FIXED — and the "→ 38" in the same comment was also wrong (real score 42) |
| F11 | Upload validation accepts all image/*, API only JPEG/PNG | ✅ FIXED — JPEG/PNG only |
| F12 | 422 message overstates ("facing the camera") | ✅ FIXED |
| F13 | E2E hardcodes firefox-1497 (only firefox-1572 installed) | ✅ FIXED |
| F14 | Credit line counts only saved looks, not the garment being tried | ✅ FIXED — selected garment counted |
| F15 | Saved look labelled simulated even if a garment was tried live | ✅ FIXED — provenance tracked per garment |
| F16 | Demo composite pastes another person's arm onto the model | ✅ FIXED — per-garment garment-only crops, visually verified |
| F17 | BUILD_PLAN.md §3.4 stale (6 pre-generated results) | ✅ FIXED — annotated as later step |
| F18 | CREDITS_LOG.md forum status stale (18:43) | ✅ FIXED — 19:20, still no reply |

**18/18 fixed. Nothing was left unfixed, and nothing was hidden.**

## F1 (Medium) — live path + false claims

**Problem:** the documented live path forwarded the client values verbatim
as `personImageUrl`/`garmentImageUrl`, but the client sends relative paths
(`assets/models/maya.jpg`) and data URLs — Clothsy accepts neither (it needs
HTTPS URLs or image IDs from `POST /images`). First live call would have
failed with 400 `INVALID_IMAGE_URL`.

**Fix — code (done before this file was written, verified then):**
- New `api/imageRefs.js` (pure, no deps, unit-tested): `classifyImageRef`
  ('https-url' | 'relative-path' | 'data-url' | 'invalid');
  `resolveImageRef(ref, origin)` — HTTPS passthrough; relative path →
  absolute deployment URL (only on public HTTPS origins; refuses
  localhost/private hosts/HTTP/missing origin); data URL (JPEG/PNG only,
  ≤ 4 MB) → `{ mode: 'upload', mimeType, base64 }`; `uploadImageToClothsy`
  (multipart `file` via global FormData/Blob, returns `{ id, expiresAt }`,
  passes upstream status/code through); `resolveImageRefsForTryon` (mixes
  URL + uploaded id in one call).
- `api/tryon.js` rewritten as the real proxy: 405 non-POST; 503
  `CLOTHSY_API_KEY_NOT_CONFIGURED` while the key is missing; validates
  consent (`true`) and the `Idempotency-Key` header; resolves image refs
  (origin from `x-forwarded-proto`/`x-forwarded-host`/`host`) before POSTing
  to Clothsy `/tryons`; returns upstream status/body.
  `api/tryon/[id].js` and `api/account.js` rewritten as real forwarding
  handlers (still 503 without key).
- `POST /images` format verified live from the official Clothsy docs 9 Dec
  2026: `POST https://api.clothsyai.fabricvton.com/api/v1/images`,
  `Authorization: Bearer <key>`, multipart form, single field `file`
  (JPEG/PNG ≤ 4 MB); `201 { id, expiresAt }`, id valid 24 h; errors 400
  UNSUPPORTED_IMAGE, 401 INVALID_API_KEY, 413 IMAGE_TOO_LARGE, 429
  RATE_LIMITED (> 30 uploads/min), 500, 503.
- New tests `tests/imageRefs.test.mjs` (9 tests): classify/resolve
  (passthrough, relative→absolute incl. subpath origin, localhost/private/
  HTTP/missing origin rejected, data-URL upload mode + oversize + bad MIME
  rejected), multipart upload returns id (stub fetch), upstream error
  passthrough (413), mixed URL+id resolution, tryon handler 405 +
  503-without-key (mock req/res).

**Fix — claims (this pass):**
- `INTEGRATION.md` §2 rewritten: the old "replace the three stubs" section
  (with the verbatim-forward snippet — the exact F1 bug) is gone; §2 now
  documents the real implementation and the `POST /images` facts. Intro
  paragraph updated ("proxy files are real implementations … that answer
  503 while the key is unset"). §3 checklist fix is F9 (below).
- `README.md`: status line → "Live try-on proxy is implemented and waiting
  for the Clothsy API key … the first live call is still untested";
  feature table → "Currently returning 503 until the key arrives — the proxy
  is real code, but the first live call is still untested"; file list →
  "real implementation (503 until the key arrives)"; Stage 1 note → "The
  live path is implemented end to end … it activates the moment the key
  arrives, but the first live call is still untested."
- `BUILD_REPORT.md`: status line → "Live try-on proxy implemented (audit F1
  fix, 9 Dec)"; feature table → "`api/` real handlers return 503 … until
  the key is set"; §"Bugs found" item 4 rewritten (the old "proxy is built
  overstated the stubs" note is itself stale now — it now records the F1
  fix); "Honest limits" → "The client, proxy handlers and error mapping are
  verified (incl. the image resolve/upload unit tests)".
- `src/main.js` How-it-works proxy paragraph (~line 487): "proxy routes
  exist as stubs" → "The proxy routes are real implementations that answer
  503 until the key arrives: they resolve each image reference first
  (relative path → absolute deployment URL, uploaded photo → POST /images,
  then the returned image id) before calling Clothsy". Header notice
  (F7) also changed "is wired" → "is implemented".
- `src/apiClient.js` header comment (~line 7): "the proxy is a stub" →
  "the proxy is a real implementation that answers 503 … while the key is
  unset".
- `src/main.js` `runTryOn` comment (live path): already rewritten in the
  F1 code pass — client sends raw refs, proxy resolves them.
- `tests/e2e-server.mjs` + `tests/e2e.test.mjs` comments: "stubs" →
  "fake /api/* handlers (test doubles)" so the test doubles are not confused
  with the real proxy.

**Still true and stated honestly:** the first live call is untested — no
key, no Clothsy call can fire yet. The proxy code is real, the live
*result* is not yet proven.

## F2 — brand labels inpainted (3 photos)

**Problem:** `white-shirt.jpg` "nimble", `sage-tee.jpg` "GRACE" (two labels),
`denim-trucker.jpg` red "STORM RIDER" label — readable third-party
trademarks, same defect class as the rejected "ZARA BASIC" photo.

**Fix — first attempt FAILED:** flat median-ring colour + noise patches came
out as obvious grey/dark rectangles (white-shirt patch far too dark vs white
fabric; sage-tee patches too dark; denim patch brown, label edge still
peeking). Originals were restored from `/tmp/orig-*.jpg` backups.

**Fix — second attempt, VERIFIED:** OpenCV Telea inpainting
(`cv2.inpaint`, radius 4) over tight masks — the label areas were filled
with the surrounding fabric texture:
- `white-shirt.jpg`: mask (265, 820, 360, 910) — the "nimble" label is gone;
  the area now reads as plain white collar fabric with natural folds. The
  tiny size tag above it is illegible and was left alone.
- `sage-tee.jpg`: masks (160, 320, 220, 360), (410, 310, 475, 355),
  (480, 310, 545, 355) — all "GRACE" text gone; only a faint soft blur
  remains at zoom, invisible at card size.
- `denim-trucker.jpg`: mask (445, 355, 550, 445) — "STORM RIDER" gone; the
  area is a soft dark blur that reads as shadow in the collar at card size.
  The small black tag at top-right is illegible and was left alone.
- Verification: zoomed crops viewed (`/tmp/check3-*.png`); final rack
  screenshot re-checked — no readable label on any of the three cards.
- `ATTRIBUTION.md` intro: records the three edits (method, date, audit F2)
  so the "no readable third-party trademarks" claim is true again.

## F3 — scarlet gown replaced

**Problem:** `scarlet-gown.jpg` subject looked young/borderline (prom-style
photo, wrist corsage) — closest to the "ambiguous age" line used to reject
candidates.

**Fix:**
- Replaced with Unsplash `photo-1566174053879-31528523f8ae` — a
  clearly-adult woman in a magenta/burgundy off-shoulder evening gown,
  seated portrait, elegant, no trademarks. File installed as
  `public/assets/garments/burgundy-gown.jpg`; the old
  `scarlet-gown.jpg` file was deleted from the repo.
- `src/data/catalogue.js` (~line 228): id `'scarlet-gown'` →
  `'burgundy-gown'`; name "Scarlet Satin Gown" → "Burgundy Satin Evening
  Gown"; blurb "Floor-length scarlet satin for the nights that matter." →
  "Rich burgundy satin for the nights that matter." (fabric "Satin, fully
  lined", price $79, sizes unchanged).
- `ATTRIBUTION.md`: gown row replaced (new Unsplash ID + name); the old
  photo added to the rejected list with the reason (young/borderline,
  no-minors rule).
- Verified: the new card renders in the e2e rack screenshot — clearly-adult
  model, burgundy gown. No test/e2e reference to 'scarlet' remains
  (grep-clean; only the ATTRIBUTION.md history mentions it).

## F4 — loose-score floor (+10, not +14)

- `src/fitEngine.js:51` comment: "down to 40 at +14 over" → "+10 over".
- `FIT_ENGINE_STUDY.md` §1 step 3: "40 at +14 over" → "40 at +10 over".
- Verified by running `scoreRegion`: +9 → 46, +10 → 40, +11 → 40,
  +14 → 40 (floor reached at +10: 100 − 10×6 = 40). Math unchanged — only
  the documentation was wrong.

## F5 — 'Good fit' dead code removed

- `src/fitEngine.js` (~line 138): the unreachable `else { verdict =
  'Good fit' }` branch replaced with a documented defensive fallback
  (`verdict = 'Loose'`) plus a comment explaining why it is unreachable
  (below 85, at least one region is always snug or loose; all-100 regions
  score 100 and take 'Ideal').
- `src/main.js`: `verdictTone` no longer lists 'Good fit'; How-it-works
  verdict list (~line 476) no longer lists it.
- `BUILD_REPORT.md`: feature table verdict list and the "Ideal/Good fit
  green" polish line → "Ideal green".
- `FIT_ENGINE_STUDY.md` §1 step 6: "Otherwise → `Good fit`." →
  unreachable note with the brute-force evidence.
- New regression test `tests/fitEngine.test.mjs` (~line 85): brute force
  over chest 60–120, waist 50–110, hips 70–130 (step 2 cm) × all 12
  garments = **357,492 combinations**, asserting 'Good fit' never appears
  (and asserting the count is exactly 357,492). Passes.

## F6 — live badge 'ready' branch

- `src/main.js` `headerHTML()` (~line 120): added the explicit branch —
  `liveStatus === 'ready'` → `<span class="badge badge-live">Live
  try-on: ready</span>` (the `.badge-live` class already existed in
  `src/styles.css`). 'unavailable' and 'checking…' branches unchanged.

## F7 — header notice conditional on liveStatus

- `src/main.js` `headerHTML()`: the notice is now built from
  `liveStatus` — ready → "Live Clothsy try-on is ready. Try-ons use the
  Clothsy API (1 credit per garment). Demo Mode is still free and costs
  0 credits."; otherwise the waiting-for-key text. It can no longer say
  "waiting for the key" once live is ready.

## F8 — secret-scan claim corrected

- `BUILD_REPORT.md` evidence section: "no `api.clothsyai` host in
  executable code; no Bos photo, no personal data (name/email/phone/
  address) in src/…" → "the `api.clothsyai` host appears only in the
  server-side proxy (`api/`) and tests, never in browser code; no Bos
  photo; no email/phone/address in src/index.html/public/api/docs (the
  author name 'Abdilla Al Amin' appears as attribution in src/main.js,
  as expected for a submission)." Verified by grep: the host appears only
  in `api/*.js` and `tests/imageRefs.test.mjs`.

## F9 — INTEGRATION.md §3 checklist fixed

- `INTEGRATION.md` (~line 75): "`git grep -i clothsy_live` must return
  nothing" (which the doc itself violated three times) →
  "`git grep -iE 'clothsy_live_[A-Za-z0-9]{8,}'` must return nothing (the
  bare `clothsy_live_…` prefix in docs is fine; it is not a key)".

## F10 — test comment corrected (two numbers, not one)

- `tests/fitEngine.test.mjs:49`: "waist ease -1 (25) -> 38" →
  "waist ease -1 (33) -> 42". The auditor flagged only the 25; re-running
  the code showed the "→ 38" was wrong too (real best score is 42:
  chest 50 + waist 33, mean 41.5 → 42). Both fixed; the assertions never
  checked these numbers, so the test passed either way.

## F11 — upload validation restricted to JPEG/PNG

- `src/demoMode.js` `readUploadAsDataUrl` (~line 131): `file.type.
  startsWith('image/')` → `file.type === 'image/jpeg' ||
  file.type === 'image/png'`. A WebP/GIF now fails fast on the client
  instead of failing live with 422 `UNSUPPORTED_IMAGE`.

## F12 — 422 message softened

- `src/apiClient.js` `friendlyError` (~line 70): "it must clearly show
  exactly one adult, facing the camera" → "it must clearly show exactly
  one adult." ("Facing the camera" is a Clothsy recommendation, not a
  requirement for `PERSON_PHOTO_REJECTED`.)

## F13 — e2e browser path updated

- `tests/e2e.test.mjs:16`: `firefox-1497` → `firefox-1572` (the version
  actually installed in `~/.cache/ms-playwright/`). The tests previously
  passed only via silent fallback to default lookup.

## F14 — credit line counts the garment being tried

- `src/main.js` `tryOnHTML()` (~lines 332–342): the credit line now
  computes `lookCost = lookCreditCost() + (selected garment not already
  in the look ? 1 : 0)` and says "This look, including the garment
  selected above: **1 credit** when live" (or "This look so far" when
  nothing new is selected). A shopper about to spend 1 credit no longer
  reads 0. Verified in the e2e result screenshot.

## F15 — look provenance tracked per garment

- `src/main.js`: new `state.liveTried = {}` (garmentId → 'live' |
  'simulated', ~line 36), set in `runTryOn` on success — `'simulated'`
  for Demo (~line 793), `'live'` for a live try-on (~line 842).
- `saveCurrentLook()` (~line 751): `simulated: ids.every((id) =>
  state.liveTried[id] !== 'live')` — a look is simulated only if every
  garment in it was tried simulated (or never tried); any garment tried
  live makes the look Live. (Previously: `state.result ?
  state.result.simulated : true`, which labelled a look simulated even
  when its garments had been tried live from the lookbar.)

## F16 — Demo Mode composite: garment-only crops

**Problem:** garment photos showing a person were pasted as rectangles over
the model — in the e2e screenshot a stranger's arm was visible on Maya's
torso.

**Fix:** per-garment `crop` box `[x0, y0, x1, y1]` (fractions of the garment
photo) in `src/data/catalogue.js`, applied in `src/demoMode.js`
`simulateTryOn` (new 4th parameter `garmentCrop`; the garment image is
cropped to the box before the cover-fit) and passed from `src/main.js`
`runTryOn`. Hanger/flat-lay photos (crochet-poncho, denim-trucker) need no
crop.

Final crops (all verified — see below):

| Garment | Crop | Why |
|---|---|---|
| white-tee | [0.30, 0.20, 0.70, 0.92] | torso only — no arms, neck, plants |
| sage-tee | [0.15, 0.00, 0.85, 1.00] | hangers, clean |
| white-shirt | [0.02, 0.28, 0.68, 1.00] | hanger, hand cut off at right |
| grey-hoodie | [0.15, 0.05, 0.85, 0.88] | back view; jeans waistband cut |
| sky-wool-coat | [0.32, 0.58, 0.68, 0.82] | coat skirt only — no face, arms, handbag |
| navy-blazer | [0.16, 0.02, 0.84, 0.36] | chest only — clasped hands cut off |
| floral-midi-dress | [0.28, 0.57, 0.72, 0.88] | skirt only — no face, arms, hand on hip |
| burgundy-gown | [0.36, 0.58, 0.64, 1.00] | bodice+skirt centre — no face, arms, shoulder skin |
| light-jeans | [0.12, 0.15, 0.58, 1.00] | jeans only — hand on thigh cut off |
| blush-trousers | [0.15, 0.25, 0.85, 0.85] | legs only — no hands in pockets, no heels |

**Verification — three rounds, because the first estimates were wrong:**
1. First crops (estimated from the small rack screenshot) still showed a
   stranger's arm in the e2e result screenshot (white-tee right arm +
   chin, caught by a zoomed crop of the screenshot).
2. Second round: all 10 crops rendered as a contact sheet and inspected —
   5 were clean, 5 still contained arms/faces/hands/bags
   (sky-wool-coat: face + outstretched arms + pink handbag; navy-blazer:
   clasped hands; floral-midi-dress: face + arms; burgundy-gown: face +
   arm; light-jeans: hand on thigh).
3. Third round: the three worst photos were re-read with a 0.1 grid
   overlay to get exact bounds; crops tightened to garment-only areas.
   Final contact sheet + 2× zooms of the two tightest crops (floral
   skirt, burgundy bodice) verified clean — pure garment fabric only
   (a hairline of skin/background remains at the extreme edge of the
   burgundy crop, inside the 9% feather fade of the composite).
- Final e2e result screenshot (`tests-e2e-shot-result.png`): the white
  tee is now a clean white torso panel over Maya — **no stranger's arm,
  no neck, no plants**. `FIT_ENGINE_STUDY.md` §2 step 3 documents the
  crop mechanism.

## F17 — BUILD_PLAN.md §3.4 annotated

- `../BUILD_PLAN.md` item 4: "the deployed app ships with 6 pre-generated
  try-on results (made during build, stored as images)" → annotated:
  "**Note (9 Dec 2026, audit F17): as built, Demo Mode is a
  clearly-labelled canvas simulation, not pre-generated images — the 6
  real pre-generated results are a later step once the Clothsy key
  arrives (see INTEGRATION.md §5).**"

## F18 — CREDITS_LOG.md forum status updated

- `CREDITS_LOG.md` log row: "no reply as of 9 Dec 18:43" → "no reply as
  of 9 Dec 19:20". The same stale timestamp in `INTEGRATION.md` intro
  was also updated to 19:20. (The forum question still has no organizer
  reply; the key still has not arrived.)

## Final test evidence (9 Dec 2026 evening, after all fixes)

- `npm run build`: **clean, 2.20 s**, 9 modules.
- `npm test`: **32/32 pass** (22 original + 9 image resolve/upload + 1 F5
  brute-force regression over 357,492 combinations), 0 fail.
- `npm run test:e2e`: **4/4 pass, ~48 s, exit 0** (rack renders 12
  garments; full demo flow measurements → Ideal M → consent → simulated
  try-on with SIMULATED PREVIEW badge → lookbook; live path fails cleanly
  with the key-missing message; routes render).
- Visual: e2e rack screenshot re-checked — new burgundy gown card
  (clearly-adult model), no readable brand labels on white-shirt /
  sage-tee / denim-trucker, new credit line ("This look, including the
  garment selected above: 1 credit when live"), new header notice
  ("Live Clothsy try-on is implemented and waiting for the API key").
  E2E result screenshot re-checked — F16 composite clean (white torso
  panel, no stranger's arm).
- Grep sweeps after the fixes: no remaining `firefox-1497`, no `+14`,
  no `scarlet-gown` id/file reference, no `18:43` timestamp, no live
  'Good fit' verdict value, no "stub" referring to the real proxy (only
  the historical note in INTEGRATION.md §2 and the "test doubles" wording
  in the e2e server).

## What was NOT changed (per the task rules)

- Fit Verdict math, idempotency, and Demo Mode honesty are untouched —
  only their documentation/comments were corrected.
- No Clothsy API call was made, no key invented, nothing submitted, no
  organizer contacted, no money spent.
- The two original photos that were edited for F2 are backed up in
  `/tmp/orig-white-shirt.jpg`, `/tmp/orig-sage-tee.jpg`,
  `/tmp/orig-denim-trucker.jpg` (ephemeral; the edited files are the ones
  in the repo).

## Remaining honest limits (not defects — blockers outside this fix)

- **No Clothsy key yet** (requested 7 Dec, forum asked 9 Dec ~09:58, no
  reply as of 19:20 WIB). The live path is real code, but the first live
  call is still untested — that is INTEGRATION.md §4, waiting on the key.
- Not deployed yet (Vercel planned after the key); no demo video yet
  (planned 22–24 Dec); no public repo yet.
- Participant count was not re-checked live; do not quote one.
