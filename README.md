# Fitting Room — AI Virtual Try-On Web Prototype

**HackTheFashion Global'26 · Team Pangeran Benawa (solo — Abdilla Al Amin) · Track: Try-On Commerce**

A shoppable fitting room, not a demo button: upload your photo once, try on a curated rack of 12 garments, get a deterministic fit verdict + size recommendation for each, save complete looks, and see what each outfit costs you per wear.

- **Hackathon:** https://hackthefashion-global-26.devpost.com/ (submission target 30 Dec 2026)
- **Demo deployment:** _not deployed yet — deploy to Vercel (free Hobby tier, no card) once the API key arrives; see INTEGRATION.md_
- **Status (9 Dec 2026): Demo Mode fully working. Live try-on proxy is implemented and waiting for the Clothsy API key (requested 7 Dec, still not delivered) — the first live call is still untested.**

## What it does

| Feature | How it works | Cost |
|---|---|---|
| **Fitting Room** | Pick a sample model or upload your photo → pick a garment → consent → try on | — |
| **Fit Verdict Engine** | Deterministic: body measurements vs the garment's size chart → verdict (Ideal / Slightly snug / Loose / Too snug / Too loose / Too small) + reasons + per-size scores. Pure JS, unit-tested, zero API cost. | 0 credits |
| **Outfit Builder / Lookbook** | Chain garments into a look (top + bottom + outerwear, or dress + outerwear), save to the browser lookbook, compare two looks side by side, share a look. | — |
| **Cost-Per-Wear & Versatility** | Price ÷ (wears/month × months kept), formula shown; versatility from how many saved looks use the garment. | 0 credits |
| **Demo Mode** | Simulated preview: the garment photo is composited over the model photo in your browser. Clearly labelled **SIMULATED PREVIEW — not a live Clothsy AI result**. Full flow testable with no key and no credits. | 0 credits |
| **Live try-on (Clothsy API)** | Browser → our serverless proxy (`POST /api/tryon`, `GET /api/tryon/:id`) → Clothsy. Key lives only in the `CLOTHSY_API_KEY` env var, never in browser code. Deterministic idempotency key per unique person+garment combination, 2.5 s polling, Clothsy error codes mapped to plain language. **Currently returning 503 until the key arrives — the proxy is real code, but the first live call is still untested; see INTEGRATION.md.** | 1 credit / garment |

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
api/tryon.js                POST /api/tryon — real implementation (503 until the key arrives)
api/tryon/[id].js           GET  /api/tryon/:id — real implementation (503 until the key arrives)
api/account.js              GET  /api/account — real implementation (503 until the key arrives)
api/imageRefs.js            Resolve/upload image references (relative path → absolute URL, data URL → POST /images)
public/assets/              Stock photos (Unsplash License) — never hotlinked
tests/                      32 unit tests + e2e (Playwright + headless Firefox)
```

## Rules compliance (verified from the official rules, 9 Dec 2026)

- Stage 1 (pass/fail): fits the theme **and uses the Clothsy AI try-on API**. The live path is implemented end to end (client + proxy, including image resolve/upload); it activates the moment the key arrives, but the first live call is still untested. Demo Mode exists so judges can test the whole experience without spending credits — it never pretends to be the API.
- Stage 2 (equally weighted): Technological Implementation, Design, Potential Impact, Quality of the Idea.
- Consent for every person whose image is processed or shown; **no images of minors**; all materials in English.
- "Go beyond a thin wrapper around one API call" — the Fit Verdict Engine, Outfit Builder, Lookbook, cost-per-wear and credit-budget UX are the complete experience around the one API call.
- Testing access: once deployed, the app will be free to use until judging ends.

## Credit budget (100 total)

See `CREDITS_LOG.md`. Rule: never run the same person+garment twice (idempotency key per unique combination; results cached). Every live try-on is logged with date, garment, result and latency.

## Photos

All photos are openly licensed stock (Unsplash License), downloaded into `public/assets/` — never hotlinked. See `ATTRIBUTION.md`. No photo of the team member is used. Every photo was visually checked: adults only, no readable third-party trademarks, no profanity.

## Licence

MIT — see `LICENSE`.
