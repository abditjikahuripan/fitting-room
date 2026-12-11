# Fit Verdict Engine & Demo Mode — algorithm study

Written 9 Dec 2026, after reading `src/fitEngine.js`, `src/demoMode.js`,
`src/data/catalogue.js` and the unit tests in full. Purpose: state
step-by-step what each algorithm does, why it behaves the way it does, where
it stops being trustworthy, and what evidence backs it — so no claim in the
submission rests on theory alone.

## 1. Fit Verdict Engine (`src/fitEngine.js`) — deterministic, 0 credits

### Inputs
- Garment: `category` (Tops / Bottoms / Dresses / Outerwear), `fit`
  (fitted / relaxed / oversized), `sizes` (XS–XL), and a `chart` of
  **"fits body" measurements in cm** (the body measurement each size is
  designed for — chest / waist / hips / length).
- Shopper: body measurements in cm (chest / waist / hips), entered directly
  or estimated from height + weight (see §1.5).

### Step-by-step
1. **Ease per region.** For one size and one region:
   `ease = garment measurement − body measurement` (cm).
2. **Ideal ease ranges** (fixed constants in `EASE_RULES`, per category;
   chest range also depends on the garment's `fit`):
   - Tops: chest fitted 2–8 / relaxed 6–14 / oversized 10–20; waist 1–6.
   - Bottoms: waist fitted 0–2 (waistbands barely stretch), hips 1–5.
   - Dresses: chest 2–8, waist 1–5, hips 1–6.
   - Outerwear: chest 6–16, waist 4–12 (room for a layer underneath).
3. **Region score (0–100)** — `scoreRegion(ease, [idealLow, idealHigh])`:
   - `ease < −2` → **0, unwearable** (garment smaller than the body).
   - Inside the ideal range → **100**.
   - Below ideal → linear from 100 at `idealLow` down to 0 at −2.
   - Above ideal → linear from 100 at `idealHigh` down to **40 at +10 over**
     (−6 points per cm over; the floor of 40 means "too loose" is never as
     bad as "too small", because a loose garment can still be worn).
4. **Size score** — `scoreSize`: the mean of the scored regions. Regions
   with no body measurement or no chart value are skipped, not scored 0.
   A size is flagged `unwearable` if any region scores 0.
5. **Best size** — `fitVerdict`: sizes sorted by score desc (ties → the
   smaller size first). The best size is the highest-scoring **wearable**
   size: an unwearable size can never be "best" while a wearable size
   exists — a 0 in one region is not averaged away.
6. **Verdict** (from the best size's score and which regions are off):
   - Every size unwearable → `Too small — size up (or pick another cut)`.
   - Best score ≥ 85 → `Ideal`.
   - 70–84 and snug regions → `Slightly snug`; 70–84 and only loose
     regions → `Loose`.
   - Below 70 with snug regions → `Too snug — try another cut`; below 70
     with loose regions → `Too loose — try another cut`.
   - Otherwise — unreachable: below 85, at least one region is always off
     (snug or loose), and all-100 regions score 100 and take `Ideal`. There
     is no `Good fit` verdict (audit F5; brute-force verified: 0 of 357,492
     combinations — see `tests/fitEngine.test.mjs`).
   - Reasons list the per-region ease against its ideal range, plus the
     closest alternative size when one exists. All sizes' scores are shown
     (`All sizes: XS 62 · S 88 · M 100 …`) so a judge can verify by hand.
7. **Size override.** The shopper can pick a different size to try on; the
   verdict still reports the best size, so the override is an informed
   choice, not a silent one.

### Worked example (verifiable by hand — also an e2e assertion)
White Tee, size M chart chest 90 / waist 74. Shopper chest 86, waist 70:
ease chest +4 (ideal fitted 2–8 → 100), waist +4 (ideal 1–6 → 100).
Best size M, fit score 100/100, verdict **Ideal**. The e2e test asserts
exactly this (`Ideal`, `Best size: M`, `Fit score 100/100`).

### Why this design wins (and where it loses)
- **Wins:** fully deterministic (same numbers → same verdict, every time);
  explainable (every number traces to a chart value and a published ease
  range); zero API cost, so judges can test it without spending credits;
  honest about uncertainty (estimates are labelled, unwearable is never
  hidden inside an average).
- **Loses / limits — stated openly, not hidden:**
  - The ease ranges are **fixed constants chosen by us, not learned from
    real returns data**. They encode standard apparel practice, not a
    fitted model. A brand whose cut runs small will be misjudged.
  - **Length is stored in the chart but not scored** — the engine scores
    chest/waist/hips only. A dress that fits the body but is too short or
    too long is not flagged. (Deliberate for v1: length preference is
    personal; flagging it as a fit failure would be dishonest.)
  - **No drape, stretch, or fabric behaviour** is modelled. A stretch
    jersey tolerates −1 cm ease; a rigid denim does not. The −2 cm
    unwearable line is a single compromise for all fabrics.
  - Only three circumferences; no posture, shoulder width, or body-shape
    input.
  - The engine scores the garment against the body, not against the
    shopper's taste (someone may *want* oversized).

### 1.5 Measurement estimator (honest approximation, never a measurement)
`estimateMeasurements` derives chest/waist/hips from height, weight and
gender with BMI-deviation linear formulas (constants documented in the code),
clamped to plausible ranges. The UI always labels the result as an estimate
and invites a tape measurement. It exists so a first-time user can see a
verdict in seconds; it must never be quoted as a measurement.

### 1.6 Cost-per-wear & Versatility Score (deterministic, formula shown)
- Cost per wear = `price / (wears per month × 24 months kept)`; the formula
  is printed next to the number (`$24 / (4 wears/mo x 24 mo) = $0.25`).
  The 24-month horizon is an assumption, shown in the open.
- Versatility = `category base + 18 × (saved looks using the garment)`,
  capped at 100. Bases: Tops 30, Bottoms 26, Outerwear 22, Dresses 14 —
  staples pair with more outfits than occasion pieces, so they start
  higher (changed 11 Dec 2026 after the live bug hunt found every garment
  starting at an identical 10/100). Base, step and look count are shown
  next to the score.

## 2. Demo Mode composite (`src/demoMode.js`) — a simulation, labelled as one

### Step-by-step
1. Load the model photo and the garment photo in the browser (both local
   stock assets, or the shopper's upload which never leaves the device).
2. Take a fixed region of the model image per garment category, as fractions
   of the image: Tops `[0.14, 0.14, 0.86, 0.60]`, Bottoms
   `[0.18, 0.44, 0.82, 0.97]`, Dresses `[0.13, 0.12, 0.87, 0.97]`,
   Outerwear `[0.08, 0.10, 0.92, 0.64]`.
3. Cover-fit the garment photo into that region, feather the edges with
   linear-gradient alpha masks (9% horizontal, 6% vertical feather),
   draw at 96% opacity over the model photo. Garment photos that show a
   person are first cropped to the garment-only area (per-garment `crop`
   box in `src/data/catalogue.js`, audit F16), so the preview does not
   paste the other person's arms onto the model.
4. Output a JPEG (quality 0.88) at 900 px wide; `elapsedMs` is the real
   measured wall-clock compositing time (`performance.now()`).

### Limits — why the SIMULATED PREVIEW label is mandatory
- Flat 2D overlay: no body segmentation, no pose adaptation, no wrinkles,
  shadows, or fabric physics. It shows *placement and colour*, not fit.
- The region fractions assume a roughly centred, facing-camera, full-length
  subject; a cropped or side-on photo will misplace the garment.
- It must never be presented as an AI result. Every Demo result carries the
  `SIMULATED PREVIEW — not a live Clothsy AI result` badge, and the latency
  line reads `Simulated in X ms — demo only, not a live API time`.
- When the key arrives, the 6 pre-generated Demo results are replaced with
  real API results (see `INTEGRATION.md` §5); the composite stays only as a
  fallback.

## 3. Evidence (measured, not claimed)
- Unit tests: `npm test` — 32 tests, all passing 9 Dec 2026 (fit engine
  incl. unwearable rule, per-garment verdicts and the F5 brute-force
  'Good fit' regression over 357,492 combinations; catalogue integrity incl.
  asset-existence and JPEG-magic checks; idempotency-key determinism/format;
  image resolve/upload incl. multipart stub and mixed URL+id resolution).
- E2E (Playwright + headless Firefox, production build): final run 9 Dec
  evening — 4/4 pass in ~48 s (rack renders 12 garments; full demo flow
  measurements → Ideal M → consent → simulated try-on with SIMULATED PREVIEW
  badge → lookbook; live path fails cleanly with the key-missing message;
  routes render; zero console/page errors). The run before the consent/focus
  fix went 2/4 and caught two real bugs — fixed and re-verified.
- All 16 photos verified as real JPEGs on disk, Unsplash License, with
  photographer attribution in `ATTRIBUTION.md`; no team-member photo used.
