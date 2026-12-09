/**
 * API client — talks ONLY to our own serverless proxy (/api/*).
 * The key never touches the browser: the proxy holds CLOTHSY_API_KEY as an
 * env var (see api/tryon.js and INTEGRATION.md).
 *
 * Current state (9 Dec 2026): the Clothsy key has NOT arrived, so the proxy
 * is a real implementation that answers 503 CLOTHSY_API_KEY_NOT_CONFIGURED
 * while the key is unset. This client already implements the full flow —
 * idempotency key, create, poll, error mapping — so the moment the key is
 * set, live try-on works with no client change. Until then every live
 * attempt surfaces a clear "key not arrived yet" message and points the
 * user at Demo Mode.
 */

export class ApiNotConfiguredError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ApiNotConfiguredError'
    this.code = 'CLOTHSY_API_KEY_NOT_CONFIGURED'
  }
}

export class ApiError extends Error {
  constructor(message, code, status) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

/**
 * Deterministic idempotency key for one person+garment combination.
 * Same combination -> same key, so Clothsy never charges twice for it
 * ("You can never be charged twice for one key" — Clothsy docs, Errors &
 * limits, verified live 9 Dec 2026). 8-128 chars, letters/digits/_/- only.
 * Trade-off, documented honestly: a combination whose try-on ended
 * `failed` returns the original failed record if retried with the same
 * key; the shopper can still try a different garment or re-upload the
 * photo. (cyrb53 — small deterministic 53-bit hash, no dependency.)
 */
export function idempotencyKeyFor(personImage, garmentImage) {
  const input = JSON.stringify([personImage, garmentImage])
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  const hex = (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0')
  return `idem-${hex}`
}

function friendlyError(status, body) {
  const code = body && body.code
  switch (status) {
    case 401:
      return new ApiError('The API key was rejected by Clothsy (401). The key may be wrong or expired.', code, status)
    case 402:
      return new ApiError('Out of Clothsy credits (402). Demo Mode still works and costs nothing.', code, status)
    case 403:
      return new ApiError('Consent is required (403). Please tick the consent checkbox and try again.', code, status)
    case 413:
      return new ApiError('Image too large (413). Photos must be 4 MB or smaller.', code, status)
    case 422:
      return new ApiError(
        'The photo was rejected (422): it must clearly show exactly one adult.',
        code,
        status
      )
    case 429:
      return new ApiError('Rate limited (429): at most 12 try-ons per minute. Please wait a moment.', code, status)
    default:
      return new ApiError(
        (body && body.message) || `The try-on service returned HTTP ${status}. Please try again.`,
        code,
        status
      )
  }
}

async function parseJsonSafe(res) {
  try {
    return await res.json()
  } catch {
    return null
  }
}

/**
 * Start a live try-on. personImage / garmentImage are the raw references
 * the UI has: a relative asset path for stock photos, a data URL for an
 * uploaded photo, or an HTTPS URL. The proxy resolves them (relative path
 * -> absolute deployment URL, data URL -> uploaded via POST /images first)
 * — see api/imageRefs.js. Returns the try-on id. Throws
 * ApiNotConfiguredError while the key is missing.
 */
export async function startTryon({ personImage, garmentImage, title, consent }) {
  const res = await fetch('/api/tryon', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKeyFor(personImage, garmentImage)
    },
    body: JSON.stringify({ personImage, garmentImage, title, consent })
  })
  const body = await parseJsonSafe(res)
  if (res.status === 503 && body && body.code === 'CLOTHSY_API_KEY_NOT_CONFIGURED') {
    throw new ApiNotConfiguredError(
      body.message ||
        'Live try-on is not available yet: the Clothsy API key has not arrived. Demo Mode works right now and costs nothing.'
    )
  }
  if (!res.ok) throw friendlyError(res.status, body)
  return body // { id, status: 'pending', pollUrl }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Poll GET /api/tryon/:id every 2.5 s until success/failed or timeout.
 * onProgress({ status, waitedMs }) is called after every poll.
 * Returns { resultUrl, latencyMs } on success.
 */
export async function waitForTryon(id, { timeoutMs = 120000, onProgress } = {}) {
  const started = Date.now()
  for (;;) {
    const res = await fetch(`/api/tryon/${encodeURIComponent(id)}`)
    const body = await parseJsonSafe(res)
    if (res.status === 503 && body && body.code === 'CLOTHSY_API_KEY_NOT_CONFIGURED') {
      throw new ApiNotConfiguredError(
        'Live try-on is not available yet: the Clothsy API key has not arrived.'
      )
    }
    if (!res.ok) throw friendlyError(res.status, body)
    if (onProgress) onProgress({ status: body.status, waitedMs: Date.now() - started })
    if (body.status === 'success') {
      return { resultUrl: body.resultUrl, latencyMs: Date.now() - started }
    }
    if (body.status === 'failed') {
      throw new ApiError(body.message || 'The try-on failed. Failures are refunded automatically — no credit was spent.', body.code, 200)
    }
    if (Date.now() - started > timeoutMs) {
      throw new ApiError('The try-on is taking longer than 2 minutes. You can keep the try-on id and check it later.', 'TIMEOUT', 408)
    }
    await sleep(2500)
  }
}

/** Remaining credits (GET /api/account). Also 503 while the key is missing. */
export async function getCredits() {
  const res = await fetch('/api/account')
  const body = await parseJsonSafe(res)
  if (res.status === 503 && body && body.code === 'CLOTHSY_API_KEY_NOT_CONFIGURED') {
    return { configured: false, credits: null, budget: 100 }
  }
  if (!res.ok) throw friendlyError(res.status, body)
  return { configured: true, credits: body.credits, budget: 100 }
}
