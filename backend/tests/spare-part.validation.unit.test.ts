import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sparePartReportQuerySchema } from '../src/validators/spare-part'

test('monthly report accepts current and historical years', () => {
  assert.equal(sparePartReportQuerySchema.parse({ year: 2026 }).year, 2026)
  assert.equal(sparePartReportQuerySchema.parse({ year: 9998 }).year, 9998)
})

test('monthly report rejects year 9999 because the next-year boundary is unsupported', () => {
  assert.throws(() => sparePartReportQuerySchema.parse({ year: 9999 }))
})
