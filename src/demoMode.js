/**
 * Demo Mode — simulated try-on preview, plus 6 pre-generated REAL results.
 *
 * IMPORTANT HONESTY NOTE: the canvas composite below is NOT an AI try-on.
 * It composites the garment photo over the model's photo in the browser
 * with a feathered mask, so the full fitting-room flow (pick -> consent ->
 * preview -> verdict -> lookbook) can be demonstrated and tested end to
 * end. Every simulated result is labelled "SIMULATED PREVIEW — not a live
 * Clothsy AI result" in the UI, and the result object carries
 * simulated: true.
 *
 * Since 11 Dec 2026, 6 model+garment pairs have REAL pre-generated
 * results made with the live Clothsy API (see PREGENERATED_RESULTS):
 * Maya + white tee / floral midi dress / denim trucker; Daniel + navy
 * blazer / white shirt; Theo + grey hoodie. For those pairs Demo Mode
 * serves the saved API image instead of the composite, with the honest
 * badge "AI-generated try-on (Clothsy API)" and the real generation
 * latency measured at generation time. All other pairs still use the
 * labelled simulation — the composite stays as the fallback.
 */

const REGIONS = {
  // fractions of the model image: [x0, y0, x1, y1]
  Tops: [0.14, 0.14, 0.86, 0.6],
  Bottoms: [0.18, 0.44, 0.82, 0.97],
  Dresses: [0.13, 0.12, 0.87, 0.97],
  Outerwear: [0.08, 0.1, 0.92, 0.64]
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Could not load image: ${src}`))
    img.src = src
  })
}

/**
 * Pre-generated REAL try-on results, made with the live Clothsy API on
 * 11 Dec 2026 (1 credit each, 6 credits total; latencies measured end to
 * end at generation time). Images live in public/assets/demo/ and ship
 * with the app, so Demo Mode can show real AI results for free.
 * Keyed by `${modelId}:${garmentId}`.
 */
export const PREGENERATED_RESULTS = {
  'maya:white-tee': { src: 'assets/demo/maya-white-tee.jpg', latencyMs: 22000, generatedAt: '11 Dec 2026' },
  'maya:floral-midi-dress': { src: 'assets/demo/maya-floral-midi-dress.jpg', latencyMs: 27000, generatedAt: '11 Dec 2026' },
  'maya:denim-trucker': { src: 'assets/demo/maya-denim-trucker.jpg', latencyMs: 25000, generatedAt: '11 Dec 2026' },
  'daniel:navy-blazer': { src: 'assets/demo/daniel-navy-blazer.jpg', latencyMs: 26000, generatedAt: '11 Dec 2026' },
  'daniel:white-shirt': { src: 'assets/demo/daniel-white-shirt.jpg', latencyMs: 26000, generatedAt: '11 Dec 2026' },
  'theo:grey-hoodie': { src: 'assets/demo/theo-grey-hoodie.jpg', latencyMs: 28000, generatedAt: '11 Dec 2026' }
}

/**
 * Load a pre-generated real result for a stock model+garment pair.
 * Returns the entry ({ src, latencyMs, generatedAt }) after verifying the
 * image actually loads, or null when no pre-generated result exists.
 * Uploaded photos ('upload') never have one. Callers fall back to the
 * labelled simulation when this returns null.
 */
/** Synchronous lookup of a pre-generated entry (no image load check). */
export function pregeneratedEntry(modelId, garmentId) {
  return PREGENERATED_RESULTS[`${modelId}:${garmentId}`] || null
}

export async function pregeneratedResult(modelId, garmentId) {
  const entry = PREGENERATED_RESULTS[`${modelId}:${garmentId}`]
  if (!entry) return null
  await loadImage(entry.src)
  return entry
}

/** Draw an image into a region with feathered edges (soft alpha mask). */
function drawFeathered(ctx, img, x, y, w, h) {
  const off = document.createElement('canvas')
  off.width = Math.max(2, Math.round(w))
  off.height = Math.max(2, Math.round(h))
  const octx = off.getContext('2d')
  // Cover-fit the garment photo into the region.
  const scale = Math.max(off.width / img.width, off.height / img.height)
  const dw = img.width * scale
  const dh = img.height * scale
  octx.drawImage(img, (off.width - dw) / 2, (off.height - dh) / 2, dw, dh)
  // Feather the edges: destination-in with a soft gradient mask.
  const featherX = Math.max(6, off.width * 0.09)
  const featherY = Math.max(6, off.height * 0.06)
  const mask = octx.createLinearGradient(0, 0, off.width, 0)
  mask.addColorStop(0, 'rgba(0,0,0,0)')
  mask.addColorStop(featherX / off.width, 'rgba(0,0,0,1)')
  mask.addColorStop(1 - featherX / off.width, 'rgba(0,0,0,1)')
  mask.addColorStop(1, 'rgba(0,0,0,0)')
  octx.globalCompositeOperation = 'destination-in'
  octx.fillStyle = mask
  octx.fillRect(0, 0, off.width, off.height)
  const maskY = octx.createLinearGradient(0, 0, 0, off.height)
  maskY.addColorStop(0, 'rgba(0,0,0,0)')
  maskY.addColorStop(featherY / off.height, 'rgba(0,0,0,1)')
  maskY.addColorStop(1 - featherY / off.height, 'rgba(0,0,0,1)')
  maskY.addColorStop(1, 'rgba(0,0,0,0)')
  octx.fillStyle = maskY
  octx.fillRect(0, 0, off.width, off.height)
  ctx.drawImage(off, x, y, w, h)
}

/**
 * Build a simulated try-on image. Returns { dataUrl, elapsedMs, simulated }.
 * elapsedMs is the REAL measured wall-clock time of the compositing step —
 * it is displayed as "Simulated in X ms — demo only, not a live API time".
 *
 * garmentCrop (optional, fractions [x0, y0, x1, y1] of the garment photo,
 * from the catalogue): garment photos that show a person are cropped to
 * the garment-only area first, so the preview does not paste the other
 * person's arms onto the model (audit finding F16). Hanger/flat-lay
 * photos need no crop.
 */
export async function simulateTryOn(modelSrc, garmentSrc, garmentCategory, garmentCrop) {
  const started = performance.now()
  const [model, garment] = await Promise.all([loadImage(modelSrc), loadImage(garmentSrc)])
  const canvas = document.createElement('canvas')
  const W = 900
  const H = Math.round((W * model.height) / model.width)
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.drawImage(model, 0, 0, W, H)

  // Crop person-worn garment photos to the garment-only area first.
  let garmentImg = garment
  if (garmentCrop) {
    const [cx0, cy0, cx1, cy1] = garmentCrop
    const cw = Math.max(2, Math.round((cx1 - cx0) * garment.width))
    const ch = Math.max(2, Math.round((cy1 - cy0) * garment.height))
    const cropped = document.createElement('canvas')
    cropped.width = cw
    cropped.height = ch
    cropped
      .getContext('2d')
      .drawImage(
        garment,
        Math.round(cx0 * garment.width),
        Math.round(cy0 * garment.height),
        cw,
        ch,
        0,
        0,
        cw,
        ch
      )
    garmentImg = cropped
  }

  const [x0, y0, x1, y1] = REGIONS[garmentCategory] || REGIONS.Tops
  const rx = x0 * W
  const ry = y0 * H
  const rw = (x1 - x0) * W
  const rh = (y1 - y0) * H
  ctx.globalAlpha = 0.96
  drawFeathered(ctx, garmentImg, rx, ry, rw, rh)
  ctx.globalAlpha = 1

  const elapsedMs = Math.round(performance.now() - started)
  // Small thumbnail so a saved look can keep its simulated preview in
  // localStorage without blowing the quota.
  const thumb = document.createElement('canvas')
  thumb.width = 450
  thumb.height = Math.round((450 * H) / W)
  thumb.getContext('2d').drawImage(canvas, 0, 0, thumb.width, thumb.height)
  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.88),
    thumbDataUrl: thumb.toDataURL('image/jpeg', 0.82),
    elapsedMs,
    simulated: true
  }
}

/** Load an uploaded user photo (File) as a data URL for the fitting room. */
export function readUploadAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    // JPEG/PNG only — the UI and the Clothsy API accept nothing else; a
    // WebP/GIF would pass an `image/*` check and then fail live with 422
    // UNSUPPORTED_IMAGE (audit finding F11).
    if (!file || (file.type !== 'image/jpeg' && file.type !== 'image/png')) {
      reject(new Error('Please choose an image file (JPEG or PNG).'))
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error('Photo must be 4 MB or smaller (same limit as the Clothsy API).'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Could not read that photo.'))
    reader.readAsDataURL(file)
  })
}
