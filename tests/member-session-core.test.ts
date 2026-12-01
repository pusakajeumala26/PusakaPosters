// @ts-nocheck -- test pure expiry and cleanup decisions without a Next request context
import assert from 'node:assert/strict';
import test from 'node:test';
import { clearInvalidSessionCookie, isMemberSessionActive } from '../src/lib/member-session-core';

const now = Date.UTC(2026, 11, 1, 0, 0, 0);
const maxAgeSeconds = 30 * 60;

test('expired member session is rejected by read logic without mutating cookie or database', () => {
  const expired = { createdAt: new Date(now - 31 * 60_000), expiresAt: new Date(now + 10 * 60_000) };
  assert.equal(isMemberSessionActive(expired, maxAgeSeconds, now), false);
});

test('cleanup route decision deletes an expired row and clears the cookie', async () => {
  const events = [];
  const expired = { id: 'session-1', createdAt: new Date(now - 31 * 60_000), expiresAt: new Date(now + 10 * 60_000) };
  const cleared = await clearInvalidSessionCookie({
    token: 'opaque-token', maxAgeSeconds, now,
    findSession: async () => expired,
    deleteSession: async (token, session) => events.push(`delete:${session.id}:${token}`),
    clearCookie: async () => events.push('clear-cookie'),
  });
  assert.equal(cleared, true);
  assert.deepEqual(events, ['delete:session-1:opaque-token', 'clear-cookie']);
});

test('cleanup does not clear a still-valid cookie', async () => {
  const events = [];
  const valid = { id: 'session-2', createdAt: new Date(now - 5 * 60_000), expiresAt: new Date(now + 25 * 60_000) };
  const cleared = await clearInvalidSessionCookie({
    token: 'opaque-token', maxAgeSeconds, now,
    findSession: async () => valid,
    deleteSession: async () => events.push('delete'),
    clearCookie: async () => events.push('clear-cookie'),
  });
  assert.equal(cleared, false);
  assert.deepEqual(events, []);
});
