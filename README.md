# Fitting Room — AI Virtual Try-On with a Fit Verdict

**HackTheFashion Global'26 · Team Pangeran Benawa (solo — Abdilla Al Amin) · Track: Try-On Commerce**

A shoppable fitting room, not a demo button: upload your photo once, try on a curated rack of 12 garments, get a deterministic fit verdict + size recommendation for each, save complete looks, and see what each outfit costs you per wear.

- **Hackathon:** https://hackthefashion-global-26.devpost.com/
- **Live demo:** https://fitting-room-sooty.vercel.app — deployed on Vercel (free Hobby tier, no card), `CLOTHSY_API_KEY` set as a server-side env var; see INTEGRATION.md. Free to use, no login.
- **Status (11 Dec 2026): deployed and verified live — every tab clicked through on the production site (Rack, Fitting Room, Lookbook, How it works). First live try-on succeeded (Maya + Classic White Tee, measured 22 s, 1 credit) and the 422 bad-photo test passed. 6 real Demo Mode results were generated with the live API (Maya + white tee / floral midi dress / denim trucker; Daniel + navy blazer / white shirt; Theo + grey hoodie), measured generation times 22–28 s each.**

## What it does

| Feature | How it works | Cost |
|---|---|---|
| **Fitting Room** | Pick a sample model or upload your photo → pick a garment → consent → try on | — |
| **Fit Verdict Engine** | Deterministic: body measurements vs the garment's size chart → verdict (Ideal / Slightly snug / Loose / Too snug / Too loose / Too small) + reasons + per-size scores + a decision line (order size, price, cost per wear, return-risk band — a labelled heuristic, not a measured probability). Pure JS, unit-tested, zero API cost. | 0 credits |
| **Outfit Builder / Lookbook** | Chain garments into a look (top + bottom + outerwear, or dress + outerwear), save to the browser lookbook, compare two looks side by side, share a look. | — |
| **Cost-Per-Wear & Versatility** | Price ÷ (wears/month × months kept), formula shown; versatility from a per-category starting point (staples start higher) plus how many saved looks use the garment. | 0 credits |
| **Demo Mode** | Real pre-generated Clothsy AI results for 6 model+garment pairs (11 Dec 2026), labelled **AI-generated try-on (Clothsy API)**; any other pair shows a simulated preview — the garment photo composited over the model photo in your browser, clearly labelled **SIMULATED PREVIEW — not a live Clothsy AI result**. Full flow testable with no key and no credits. | 0 credits |
| **Live try-on (Clothsy API)** | Browser → our serverless proxy (`POST /api/tryon`, `GET /api/tryon/:id`) → Clothsy. Key lives only in the `CLOTHSY_API_KEY` env var, never in browser code. Deterministic idempotency key per unique person+garment combination, 2.5 s polling, Clothsy error codes mapped to plain language. **Verified live 11 Dec 2026: `GET /account` returned 100 credits, first try-on succeeded in 22 s; the proxy returns 503 only while `CLOTHSY_API_KEY` is unset — see INTEGRATION.md and CREDITS_LOG.md.** | 1 credit / garment |

## Run it locally

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests: fit engine + catalogue + idempotency key (node --test)
npm run build    # vite build -> dist/
npm run preview  # serve the production build on :4173
```

No API key, no account, no card needed for Demo Mode.

## Project layout

```
index.html                  App shell
src/main.js                 Hash router + all views + try-on flows
src/styles.css              All styling (system fonts, no external assets)
src/data/catalogue.js       12 garments (size charts, prices), 3 sample models
src/fitEngine.js            Deterministic Fit Verdict Engine + cost-per-wear
src/demoMode.js             Simulated preview (canvas composite, labelled)
src/apiClient.js            Live client: idempotency, create, poll, errors
src/lookbook.js             localStorage lookbook
api/tryon.js                POST /api/tryon — serverless proxy to Clothsy (503 while CLOTHSY_API_KEY is unset)
api/tryon/[id].js           GET  /api/tryon/:id — poll a try-on (503 while CLOTHSY_API_KEY is unset)
api/account.js              GET  /api/account — credit balance (503 while CLOTHSY_API_KEY is unset)
api/imageRefs.js            Resolve/upload image references (relative path → absolute URL, data URL → POST /images)
public/assets/              Stock photos (Unsplash License) — never hotlinked
public/assets/demo/         6 pre-generated real Clothsy AI try-on results (11 Dec 2026) served by Demo Mode
tests/                      41 unit tests + e2e (Playwright + headless Firefox)
```

## Rules compliance (verified from the official rules, 9 Dec 2026)

- Stage 1 (pass/fail): fits the theme **and uses the Clothsy AI try-on API**. The live path is implemented end to end (client + proxy, including image resolve/upload) and verified live 11 Dec 2026 (first try-on succeeded in 22 s; see CREDITS_LOG.md). Demo Mode exists so judges can test the whole experience without spending credits — it never pretends to be the API: real pre-generated results carry the AI badge, simulations carry the SIMULATED PREVIEW badge.
- Stage 2 (equally weighted): Technological Implementation, Design, Potential Impact, Quality of the Idea.
- Consent for every person whose image is processed or shown; **no images of minors**; all materials in English.
- "Go beyond a thin wrapper around one API call" — the Fit Verdict Engine, Outfit Builder, Lookbook, cost-per-wear and credit-budget UX are the complete experience around the one API call.
- Testing access: the app is deployed at https://fitting-room-sooty.vercel.app and free to use (no login) until judging ends.

## Credit budget (100 total)

See `CREDITS_LOG.md`. Rule: send a deterministic idempotency key per unique person+garment combination, designed so a retry does not render or charge twice; results already produced are cached in memory for the session and reused. Every live try-on is logged with date, garment, result and latency.

## Photos

All photos are openly licensed stock (Unsplash License), downloaded into `public/assets/` — never hotlinked. See `ATTRIBUTION.md`. No photo of the team member is used. Every photo was visually checked: adults only, no readable third-party trademarks, no profanity.

## Licence

MIT — see `LICENSE`.
