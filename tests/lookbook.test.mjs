import test from 'node:test'
import assert from 'node:assert/strict'
import { addGarmentToLook, findDuplicateLook, lookKey, slotOfCategory } from '../src/lookbook.js'
import { garmentById } from '../src/data/catalogue.js'
import { pregeneratedEntry } from '../src/demoMode.js'

const add = (ids, id) => addGarmentToLook(ids, garmentById(id), garmentById)

test('slotOfCategory: one slot per category group', () => {
  assert.equal(slotOfCategory('Tops'), 'top')
  assert.equal(slotOfCategory('Bottoms'), 'bottom')
  assert.equal(slotOfCategory('Dresses'), 'dress')
  assert.equal(slotOfCategory('Outerwear'), 'outerwear')
})

test('addGarmentToLook: same-slot swap reports what was replaced', () => {
  const r = add(['sky-wool-coat'], 'navy-blazer')
  assert.deepEqual(r.next, ['navy-blazer'])
  assert.deepEqual(r.replacedIds, ['sky-wool-coat'])
  assert.equal(r.alreadyIn, false)
})

test('addGarmentToLook: a dress replaces top+bottom, keeps outerwear', () => {
  const r = add(['white-tee', 'light-jeans', 'denim-trucker'], 'floral-midi-dress')
  assert.deepEqual(r.next, ['denim-trucker', 'floral-midi-dress'])
  assert.deepEqual([...r.replacedIds].sort(), ['light-jeans', 'white-tee'])
})

test('addGarmentToLook: top/bottom replaces a dress; duplicate add is a no-op', () => {
  const r = add(['floral-midi-dress', 'denim-trucker'], 'white-tee')
  assert.deepEqual(r.next, ['denim-trucker', 'white-tee'])
  assert.deepEqual(r.replacedIds, ['floral-midi-dress'])
  const dup = add(['white-tee'], 'white-tee')
  assert.equal(dup.alreadyIn, true)
  assert.deepEqual(dup.next, ['white-tee'])
})

test('findDuplicateLook: same model + same pieces (any order) is a duplicate', () => {
  const looks = [{ id: 'a', modelId: 'maya', garmentIds: ['white-tee', 'light-jeans'] }]
  assert.equal(findDuplicateLook(looks, { modelId: 'maya', garmentIds: ['light-jeans', 'white-tee'] })?.id, 'a')
  assert.equal(findDuplicateLook(looks, { modelId: 'daniel', garmentIds: ['white-tee', 'light-jeans'] }), null)
  assert.equal(findDuplicateLook(looks, { modelId: 'maya', garmentIds: ['white-tee'] }), null)
  assert.equal(lookKey({ modelId: 'maya', garmentIds: ['b', 'a'] }), 'maya|a,b')
})

test('pregeneratedEntry: only the 6 real pairs resolve', () => {
  assert.equal(pregeneratedEntry('maya', 'white-tee')?.src, 'assets/demo/maya-white-tee.jpg')
  assert.equal(pregeneratedEntry('maya', 'sage-tee'), null)
  assert.equal(pregeneratedEntry('upload', 'white-tee'), null)
})
