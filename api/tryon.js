/**
 * POST /api/tryon — serverless proxy for the Clothsy AI try-on API.
 *
 * REAL IMPLEMENTATION (fixed 9 Dec 2026, audit finding F1) — not a stub.
 * Until the Clothsy API key arrives it still answers 503
 * CLOTHSY_API_KEY_NOT_CONFIGURED and performs NO call to Clothsy (the key
 * lives only in the Vercel env var CLOTHSY_API_KEY — never in browser code,
 * this repo, or any response).
 *
 * Once the key is set, the handler:
 * 1. Validates consent (must be `true`) and the `Idempotency-Key` header.
 * 2. Resolves both image references (see api/imageRefs.js):
 *    - HTTPS URL -> passed through as `…ImageUrl`.
 *    - relative asset path (`assets/models/maya.jpg`) -> absolute
 *      deployment URL (`https://<host>/assets/models/maya.jpg`).
 *    - data URL (uploaded photo) -> uploaded via POST /images first,
 *      then used as `…ImageId`.
 *    Forwarding the raw values verbatim would fail with 400
 *    INVALID_IMAGE_URL — that was the F1 bug.
 * 3. POSTs to Clothsy /tryons and returns the upstream status/body.
 *
 * First live test: INTEGRATION.md §4.
 */
import { resolveImageRefsForTryon, ImageRefError } from './imageRefs.js'

const CLOTHSY_API_BASE = 'https://api.clothsyai.fabricvton.com/api/v1'

const NOT_CONFIGURED = {
  error: 'Live try-on is not configured yet',
  code: 'CLOTHSY_API_KEY_NOT_CONFIGURED',
  message:
    'Live try-on is not available yet: the Clothsy API key has not arrived (requested 7 Dec 2026). Demo Mode works right now and costs 0 credits.'
}

/** Deployment origin from the request (Vercel always serves HTTPS). */
function requestOrigin(req) {
  const proto = (req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim()
  const host = req.headers['x-forwarded-host'] || req.headers.host
  if (!host) return null
  return `${proto}://${host}`
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  }

  const apiKey = process.env.CLOTHSY_API_KEY
  if (!apiKey) return res.status(503).json(NOT_CONFIGURED)

  const { personImage, garmentImage, title, consent } = req.body || {}
  if (consent !== true) {
    return res.status(403).json({ error: 'Consent is required', code: 'CONSENT_REQUIRED' })
  }
  const idempotencyKey = req.headers['idempotency-key']
  if (!idempotencyKey) {
    return res
      .status(400)
      .json({ error: 'Idempotency-Key header is required', code: 'MISSING_IDEMPOTENCY_KEY' })
  }

  // Resolve image references first — a raw relative path or data URL would
  // be rejected by Clothsy (400 INVALID_IMAGE_URL). See api/imageRefs.js.
  let images
  try {
    images = await resolveImageRefsForTryon({
      personImage,
      garmentImage,
      origin: requestOrigin(req),
      apiKey
    })
  } catch (err) {
    if (err instanceof ImageRefError) {
      return res.status(400).json({ error: err.message, code: err.code })
    }
    if (err.status) {
      return res.status(err.status).json({ error: err.message, code: err.code || 'UPLOAD_FAILED' })
    }
    return res.status(400).json({ error: err.message, code: 'INVALID_IMAGE_REF' })
  }

  const upstream = await fetch(`${CLOTHSY_API_BASE}/tryons`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Idempotency-Key': idempotencyKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ ...images, title, consent: true })
  })
  const body = await upstream.json().catch(() => null)
  return res.status(upstream.status).json(body || { error: 'Upstream error', code: 'UPSTREAM_ERROR' })
}
