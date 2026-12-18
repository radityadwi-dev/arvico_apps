import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ownerEmailSchema } from '../src/auth/auth.validation'

test('owner email validation accepts a valid email', () => {
  assert.equal(ownerEmailSchema.parse(' Owner@example.com ').toLowerCase(), 'owner@example.com')
})

test('owner email validation rejects invalid emails', () => {
  assert.throws(() => ownerEmailSchema.parse('not-an-email'))
  assert.throws(() => ownerEmailSchema.parse('owner@example.com\nDROP TABLE owner_account'))
})
