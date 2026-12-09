import test from 'node:test'
import assert from 'node:assert/strict'
import { idempotencyKeyFor } from '../src/apiClient.js'

// The idempotency key must be deterministic per person+garment combination:
// the same combination may never be charged twice (Clothsy docs: "You can
// never be charged twice for one key"), and the key format must satisfy
// Clothsy's rules (8-128 chars, letters/digits/_/- only).

test('idempotency key is deterministic per person+garment', () => {
  const a = idempotencyKeyFor('assets/models/maya.jpg', 'assets/garments/white-tee.jpg')
  const b = idempotencyKeyFor('assets/models/maya.jpg', 'assets/garments/white-tee.jpg')
  assert.equal(a, b, 'same combination -> same key')
  assert.match(a, /^idem-[0-9a-f]{16}$/, 'idem- + 16 hex chars')
  assert.ok(a.length >= 8 && a.length <= 128, 'length within 8-128')
})

test('idempotency key differs across combinations', () => {
  const a = idempotencyKeyFor('assets/models/maya.jpg', 'assets/garments/white-tee.jpg')
  const otherGarment = idempotencyKeyFor('assets/models/maya.jpg', 'assets/garments/sage-tee.jpg')
  const otherModel = idempotencyKeyFor('assets/models/daniel.jpg', 'assets/garments/white-tee.jpg')
  assert.notEqual(a, otherGarment, 'different garment -> different key')
  assert.notEqual(a, otherModel, 'different model -> different key')
})
