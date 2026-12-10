# Credit log — Clothsy API (100 try-ons per team)

Rule: 1 credit per finished try-on; failures refund automatically. Never run
the same person+garment twice (idempotency key per unique combination; cache
results by hash). Log every live try-on here with date, garment, result and
latency. Demo Mode costs 0 credits and is never logged here.

## Budget plan (from BUILD_PLAN.md)

| Use | Credits |
|---|---|
| First live test + latency measurement | ~5 |
| Dev & QA of the flow | ~30 |
| 6 pre-generated Demo Mode results (real API) | ~6–10 |
| Video shoot takes | ~10 |
| Buffer for judges' live testing + fixes | ~30 |
| Reserve (do not touch unless needed) | ~15 |

## Log

| Date (WIB) | Garment | Person | Result | Latency | Credits used | Running total |
|---|---|---|---|---|---|---|
| — | — | — | _No live try-ons yet. The API key has not arrived (requested 7 Dec 2026; checked 8 Dec 20:00, 9 Dec 09:00 — still missing; organizer asked via Devpost forum 9 Dec ~09:58, no reply as of 10 Dec 16:38 WIB — forum still 0 comments, Gmail checked incl. Spam, no Clothsy email)._ | — | 0 | 0 / 100 |
