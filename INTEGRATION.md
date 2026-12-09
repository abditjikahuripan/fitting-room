# INTEGRATION.md — plugging in the Clothsy API key when it arrives

**Status 9 Dec 2026: the key has NOT arrived.** Form submitted 7 Dec ~19:57 WIB
(promised within 24 h). Checked 8 Dec 20:00 and 9 Dec 09:00 — inbox, spam and
trash all empty. Organizer asked via the Devpost forum 9 Dec ~09:58
(`forum_topics/46131`); no reply as of 9 Dec 19:20. Do NOT invent a key, do
NOT pay for credits, do NOT create a Clothsy platform account.

Everything below is a **checklist + documentation**. The proxy files (`api/`)
are real implementations (audit F1 fix, 9 Dec 2026) that answer 503 while
`CLOTHSY_API_KEY` is unset — so no Clothsy call can fire yet — and the
browser client (`src/apiClient.js`) already implements create + poll + error
mapping against our own `/api/*` routes. When the key arrives, the work is:
set one env var, deploy, run the first live test (§4). No code in §2 needs
writing — it documents what the proxy already does.

## 1. When the key arrives

1. Read the email. The hackathon key is expected to start with `clothsy_live_…` (per the 7 Dec doc read — the email itself is authoritative; if it shows a different format, stop and re-read it).
2. **Never** paste the key in chat, in the repo, in browser code, or in a
   screenshot. It lives in exactly one place: the Vercel env var
   `CLOTHSY_API_KEY` (Project Settings → Environment Variables → Production).
3. Verify the format: `clothsy_live_` + token. If the email contains anything
   else (a dashboard link, a different prefix), stop and re-read the email.
4. Deploy: `vercel --prod` (or push to the connected repo). Confirm the
   deployment has the env var set — redeploy after adding it.

## 2. The proxy is real code — no stub replacement needed (audit F1)

The proxy files (`api/`) are real implementations, written 9 Dec 2026
after the audit found the stub design would fail on first use: the client
sends the person/garment exactly as it has them — a relative asset path
(`assets/models/maya.jpg`) for stock photos or a data URL for an uploaded
photo — and Clothsy accepts neither. The proxy resolves them first
(`api/imageRefs.js`, unit-tested in `tests/imageRefs.test.mjs`):

- **HTTPS URL** → passed through as `personImageUrl` / `garmentImageUrl`.
- **Relative path** → resolved to an absolute URL on the deployment origin
  (from `x-forwarded-proto` / `x-forwarded-host` / `host`); refused on
  localhost, private hosts, plain HTTP, or a missing origin.
- **Data URL (JPEG/PNG, ≤ 4 MB)** → uploaded first via `POST /images`
  (multipart `file` field; `201 { id, expiresAt }`, id valid 24 h) and the
  returned id is passed as `personImageId` / `garmentImageId`. One try-on
  may mix a URL for one image and an uploaded id for the other.
- **POST /images facts** (verified from the official docs 9 Dec 2026):
  `POST https://api.clothsyai.fabricvton.com/api/v1/images`,
  `Authorization: Bearer <key>`, multipart form, single field `file`
  (JPEG/PNG ≤ 4 MB); errors 400 UNSUPPORTED_IMAGE, 401 INVALID_API_KEY,
  413 IMAGE_TOO_LARGE, 429 RATE_LIMITED (> 30 uploads/min), 500, 503.

`api/tryon.js` validates consent (`true`) and the `Idempotency-Key`
header, resolves both image refs, then POSTs to Clothsy `/tryons` and
returns the upstream status/body. `api/tryon/[id].js` and `api/account.js`
forward `GET /tryons/{id}` and `GET /account`. **All three answer 503
`CLOTHSY_API_KEY_NOT_CONFIGURED` while the key is unset** — so no Clothsy
call can fire yet, and the first live test (§4) is still the moment of
truth. Nothing in this section needs to be written when the key arrives:
the work is only to set the env var (§1), deploy, and run the first live
test.

API facts below are verified from the official Clothsy docs (read 7 Dec 2026;
intro + errors pages re-verified live 9 Dec 19:08–19:13 WIB — base URL,
1 credit per finished try-on, failures refunded, 12 starts/min, poll every
2–3 s, resultUrl valid 24 h, error codes, all confirmed; see BUILD_PLAN.md §2):
`Authorization: Bearer <key>`; `Idempotency-Key` **required** on POST
`/tryons` (8–128 chars, letters/digits/`_`/`-`; a deterministic hash per
unique person+garment — see `src/apiClient.js` `idempotencyKeyFor`); `POST /tryons` → `202 { id, status: "pending", pollUrl }`;
`GET /tryons/{id}` → `{ id, status, resultUrl?, message? }` with status
`pending` / `success` / `failed`; `GET /account` → credits remaining;
1 credit per finished try-on, failures refunded; rate limit 12/min;
`resultUrl` valid 24 h — download and store it promptly.

## 3. Deploy checklist

- [ ] `CLOTHSY_API_KEY` set in Vercel (Production). No key anywhere in the repo (`git grep -iE 'clothsy_live_[A-Za-z0-9]{8,}'` must return nothing — the bare `clothsy_live_…` prefix in docs is fine; it is not a key).
- [ ] `vercel --prod` succeeds; `GET /api/account` returns a credit balance (expect 100).
- [ ] Live try-on works end to end from the deployed site (not just localhost).
- [ ] No key in browser network tab, build output, or logs.

## 4. First live test (spend ~5 credits, log them)

1. `GET /api/account` → confirm **100 credits**.
2. One live try-on (Maya + Classic White Tee) → record the real end-to-end
   latency and save the `resultUrl` image (it expires in 24 h).
3. One bad-photo test (e.g. a landscape photo as the person image) → confirm
   the 422 path and the friendly error message.
4. Log all three in `CREDITS_LOG.md` with date, garment, result, latency.

## 5. Replace the Demo simulations with real results

Once live try-on works, generate the 6 pre-generated Demo Mode results with
the real API (budget ~6–10 credits): Maya + white tee / floral midi dress /
denim trucker; Daniel + navy blazer / white shirt; Theo + grey hoodie.
Download each `resultUrl` promptly into `public/assets/demo/` and wire
`src/demoMode.js` to serve those images (with the "AI-generated try-on
(Clothsy API)" caption) instead of the canvas composite. Keep the composite
as a fallback only. Update this file and the README when done.

## 6. Then, per BUILD_PLAN.md

Video (22–24 Dec), final QA (25–27 Dec), submit on Devpost (target 30 Dec,
deadline 1 Jan 2027 06:45 WIB — official rules; the event listing says
05:00 WIB, but the rules prevail). Description must note the track
(Try-On Commerce) and the form's "Virtual Try-On Innovation" label.
