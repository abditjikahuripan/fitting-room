/**
 * Image references for the Clothsy proxy (`api/tryon.js`).
 *
 * THE F1 PROBLEM (found by the independent audit, 9 Dec 2026): the client
 * sends the person/garment as it has them — a RELATIVE asset path for stock
 * photos (`assets/models/maya.jpg`) or a DATA URL for an uploaded photo
 * (`data:image/jpeg;base64,…`). Clothsy only accepts an HTTPS URL
 * (`personImageUrl` / `garmentImageUrl`) or an image id from POST /images
 * (`personImageId` / `garmentImageId`). Forwarding the raw values verbatim
 * would fail with 400 INVALID_IMAGE_URL on the very first live try-on.
 *
 * So the proxy resolves every reference BEFORE calling /tryons:
 * - HTTPS URL .............. passed through as `…ImageUrl`.
 * - relative asset path ... resolved against the deployment origin
 *   (`https://<host>/assets/…`). Only on a public HTTPS deployment —
 *   Clothsy cannot fetch localhost or a private host, so those are
 *   refused with a clear error instead of a confusing upstream 400.
 * - data URL (JPEG/PNG) ... decoded and uploaded via POST /images
 *   (multipart `file` field; free, no credit; id valid 24 h), then used
 *   as `…ImageId`.
 *
 * Verified against the official Clothsy docs (read live 9 Dec 2026,
 * docs/api/endpoints/upload-image + create-try-on): POST /images takes
 * multipart/form-data with a single `file` field, returns
 * 201 `{ id: "img_…", expiresAt }`; POST /tryons takes exactly one of
 * `personImageUrl` / `personImageId` (same for garment); image URLs must
 * be HTTPS, return the image with HTTP 200, no redirects, ≤ 4 MB.
 *
 * This module is pure (no framework, no key) so it is unit-tested in
 * `tests/imageRefs.test.mjs`. The actual Clothsy calls still need the key
 * and are verified by the first live test (INTEGRATION.md §4).
 */

const CLOTHSY_API_BASE = 'https://api.clothsyai.fabricvton.com/api/v1'
const MAX_IMAGE_BYTES = 4 * 1024 * 1024

export class ImageRefError extends Error {
  constructor(message, code = 'INVALID_IMAGE_REF') {
    super(message)
    this.name = 'ImageRefError'
    this.code = code
  }
}

/** 'https-url' | 'relative-path' | 'data-url' | 'invalid' */
export function classifyImageRef(ref) {
  if (typeof ref !== 'string' || ref.trim() === '') return 'invalid'
  if (/^data:image\/(jpeg|png);base64,/i.test(ref)) return 'data-url'
  if (/^data:/i.test(ref)) return 'invalid' // a data URL, but not a JPEG/PNG base64 one
  if (/^https:\/\//i.test(ref)) return 'https-url'
  if (/^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith('//')) return 'invalid' // http:// or another scheme
  return 'relative-path'
}

function isPrivateHostname(hostname) {
  const h = String(hostname || '').toLowerCase()
  if (h === 'localhost' || h.endsWith('.localhost') || h === '::1' || h === '[::1]') return true
  if (/^(127\.|10\.|192\.168\.)/.test(h)) return true
  const m = h.match(/^172\.(\d+)\./)
  if (m && Number(m[1]) >= 16 && Number(m[1]) <= 31) return true
  return false
}

/**
 * Resolve one image reference into what Clothsy accepts.
 * Returns `{ mode: 'url', url }` or `{ mode: 'upload', mimeType, base64 }`.
 * Throws ImageRefError for anything Clothsy could not use.
 *
 * @param {string} ref — HTTPS URL, relative asset path, or JPEG/PNG data URL
 * @param {string|null} origin — deployment origin, e.g. `https://fitting-room.vercel.app`
 */
export function resolveImageRef(ref, origin) {
  const kind = classifyImageRef(ref)
  if (kind === 'https-url') return { mode: 'url', url: ref }
  if (kind === 'data-url') {
    const m = ref.match(/^data:(image\/(jpeg|png));base64,(.*)$/is)
    const mimeType = m[1].toLowerCase()
    const base64 = m[3]
    const bytes = Buffer.from(base64, 'base64')
    if (bytes.length === 0) {
      throw new ImageRefError('The uploaded photo is empty.', 'INVALID_IMAGE_REF')
    }
    if (bytes.length > MAX_IMAGE_BYTES) {
      throw new ImageRefError(
        `The uploaded photo is larger than 4 MB (${(bytes.length / 1024 / 1024).toFixed(1)} MB).`,
        'IMAGE_TOO_LARGE'
      )
    }
    return { mode: 'upload', mimeType, base64 }
  }
  if (kind === 'relative-path') {
    if (!origin) {
      throw new ImageRefError(
        'Cannot resolve a relative image path without the deployment origin.',
        'INVALID_IMAGE_REF'
      )
    }
    let originUrl
    try {
      originUrl = new URL(origin)
    } catch {
      throw new ImageRefError(`Invalid deployment origin: ${origin}`, 'INVALID_IMAGE_REF')
    }
    if (originUrl.protocol !== 'https:') {
      throw new ImageRefError(
        'Relative image paths can only be resolved on a public HTTPS deployment — Clothsy cannot fetch from localhost or plain HTTP.',
        'INVALID_IMAGE_REF'
      )
    }
    if (isPrivateHostname(originUrl.hostname)) {
      throw new ImageRefError(
        'Relative image paths can only be resolved on a public deployment — Clothsy cannot fetch from a private host.',
        'INVALID_IMAGE_REF'
      )
    }
    return { mode: 'url', url: new URL(ref, originUrl.href).href }
  }
  throw new ImageRefError(
    'The image reference is not a usable HTTPS URL, a relative asset path, or a JPEG/PNG data URL.',
    'INVALID_IMAGE_REF'
  )
}

/**
 * Upload one image to Clothsy (POST /images, multipart `file` field).
 * Uploading is free and uses no credit. Returns `{ id, expiresAt }`
 * (id valid 24 h). `fetchImpl` is injectable for tests.
 */
export async function uploadImageToClothsy({ apiKey, mimeType, base64, fetchImpl = fetch }) {
  const bytes = Buffer.from(base64, 'base64')
  const form = new FormData()
  form.append('file', new Blob([bytes], { type: mimeType }), mimeType === 'image/png' ? 'upload.png' : 'upload.jpg')
  const res = await fetchImpl(`${CLOTHSY_API_BASE}/images`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const err = new Error(body?.message || `Image upload failed (HTTP ${res.status}).`)
    err.status = res.status
    err.code = body?.code || 'UPLOAD_FAILED'
    throw err
  }
  if (!body?.id) throw new Error('Image upload succeeded but returned no image id.')
  return { id: body.id, expiresAt: body.expiresAt }
}

/**
 * Resolve both try-on images into the exact fields POST /tryons wants:
 * `{ personImageUrl | personImageId, garmentImageUrl | garmentImageId }`.
 * Data URLs are uploaded first (free); relative paths become absolute
 * deployment URLs; HTTPS URLs pass through.
 */
export async function resolveImageRefsForTryon({ personImage, garmentImage, origin, apiKey, fetchImpl = fetch }) {
  const out = {}
  for (const [ref, urlKey, idKey] of [
    [personImage, 'personImageUrl', 'personImageId'],
    [garmentImage, 'garmentImageUrl', 'garmentImageId']
  ]) {
    const resolved = resolveImageRef(ref, origin)
    if (resolved.mode === 'url') {
      out[urlKey] = resolved.url
    } else {
      const uploaded = await uploadImageToClothsy({ apiKey, mimeType: resolved.mimeType, base64: resolved.base64, fetchImpl })
      out[idKey] = uploaded.id
    }
  }
  return out
}
