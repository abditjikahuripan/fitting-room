/**
 * Lookbook — saved looks live in the browser (localStorage). No account,
 * no database, nothing leaves the device. A look is a model + up to 3
 * garments (top, bottom, outerwear — or a dress + outerwear). Each garment
 * in a look costs 1 Clothsy credit when tried on live, so the UI always
 * shows the credit cost BEFORE the shopper confirms.
 */

const KEY = 'fittingroom.lookbook.v1'
const MAX_GARMENTS_PER_LOOK = 3

export function loadLooks() {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveLooks(looks) {
  try {
    localStorage.setItem(KEY, JSON.stringify(looks))
  } catch {
    // Storage full or unavailable (private mode): lookbook just won't persist.
  }
}

export function addLook(look) {
  const looks = loadLooks()
  const entry = {
    id: `look-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    ...look
  }
  looks.unshift(entry)
  saveLooks(looks)
  return entry
}

export function removeLook(id) {
  saveLooks(loadLooks().filter((l) => l.id !== id))
}

export function lookById(id) {
  return loadLooks().find((l) => l.id === id) || null
}

/** How many saved looks use this garment (drives the Versatility Score). */
export function looksUsingGarment(garmentId) {
  return loadLooks().filter((l) => (l.garmentIds || []).includes(garmentId)).length
}

/** Outfit slot for a garment category: one piece per slot, max 3. */
export function slotOfCategory(category) {
  if (category === 'Dresses') return 'dress'
  if (category === 'Outerwear') return 'outerwear'
  if (category === 'Bottoms') return 'bottom'
  return 'top'
}

/**
 * Add a garment to a look (array of ids), respecting one-per-slot: a
 * dress replaces top+bottom, a top/bottom replaces a dress, otherwise
 * the same slot is replaced. Returns { next, replacedIds, alreadyIn }
 * so the UI can tell the shopper exactly what was swapped out instead
 * of changing the look silently.
 */
export function addGarmentToLook(currentIds, garment, garmentByIdFn) {
  if (currentIds.includes(garment.id)) {
    return { next: [...currentIds], replacedIds: [], alreadyIn: true }
  }
  const slot = slotOfCategory(garment.category)
  const replacedIds = []
  let next = currentIds.filter((id) => {
    const other = garmentByIdFn(id)
    if (!other) return false
    const os = slotOfCategory(other.category)
    let keep
    if (slot === 'dress') keep = os === 'outerwear'
    else if (os === 'dress') keep = slot === 'outerwear'
    else keep = os !== slot
    if (!keep) replacedIds.push(id)
    return keep
  })
  next.push(garment.id)
  if (next.length > MAX_GARMENTS_PER_LOOK) {
    replacedIds.push(...next.slice(0, next.length - MAX_GARMENTS_PER_LOOK))
    next = next.slice(-MAX_GARMENTS_PER_LOOK)
  }
  return { next, replacedIds, alreadyIn: false }
}

/** Identity of a look for duplicate detection: same model + same pieces. */
export function lookKey(look) {
  return `${look.modelId || ''}|${[...(look.garmentIds || [])].sort().join(',')}`
}

/** An already-saved look with the same model and pieces, or null. */
export function findDuplicateLook(looks, candidate) {
  const key = lookKey(candidate)
  return looks.find((l) => lookKey(l) === key) || null
}

export { MAX_GARMENTS_PER_LOOK }
