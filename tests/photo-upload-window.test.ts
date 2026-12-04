// @ts-nocheck -- pure date/permission rules
import assert from 'node:assert/strict';
import test from 'node:test';
import { deadlineFromInput, deadlineTimerDelayMs, deadlineTimeFromParts, deadlineTimeToInput, deadlineTimeToParts, deadlineToInput, isPhotoUploadAllowed, isUploadDeadlineExpired } from '../src/lib/photo-upload-window';

test('date-only deadline stays open through the end of that day in WIB', () => {
  const deadline = deadlineFromInput('2026-12-04');
  assert.equal(deadline.toISOString(), '2026-12-04T16:59:59.999Z');
  assert.equal(deadlineToInput(deadline), '2026-12-04');
  assert.equal(isPhotoUploadAllowed({ uploadOpen: true, deadline }, new Date('2026-12-04T16:59:59.999Z')), true);
  assert.equal(isPhotoUploadAllowed({ uploadOpen: true, deadline }, new Date('2026-12-04T17:00:00.000Z')), false);
  assert.equal(isUploadDeadlineExpired({ deadline }, new Date('2026-12-04T17:00:00.000Z')), true);
});

test('manual closure wins even when the deadline is still in the future', () => {
  const deadline = deadlineFromInput('2026-12-10');
  assert.equal(isPhotoUploadAllowed({ uploadOpen: false, deadline }, new Date('2026-12-04T00:00:00Z')), false);
});

test('chosen hour and minute are stored and enforced as WIB', () => {
  const deadline = deadlineFromInput('2026-12-04', '10:30');
  assert.equal(deadline.toISOString(), '2026-12-04T03:30:59.999Z');
  assert.equal(deadlineTimeToInput(deadline), '10:30');
  assert.equal(isPhotoUploadAllowed({ uploadOpen: true, deadline }, new Date('2026-12-04T03:30:59.999Z')), true);
  assert.equal(isPhotoUploadAllowed({ uploadOpen: true, deadline }, new Date('2026-12-04T03:31:00.000Z')), false);
});

test('12-hour deadline fields convert correctly to and from 24-hour WIB values', () => {
  assert.deepEqual(deadlineTimeToParts('00:05'), { hour: '12', minute: '05', period: 'AM' });
  assert.deepEqual(deadlineTimeToParts('12:45'), { hour: '12', minute: '45', period: 'PM' });
  assert.deepEqual(deadlineTimeToParts('23:59'), { hour: '11', minute: '59', period: 'PM' });
  assert.equal(deadlineTimeFromParts('12', '05', 'AM'), '00:05');
  assert.equal(deadlineTimeFromParts('12', '45', 'PM'), '12:45');
  assert.equal(deadlineTimeFromParts('11', '59', 'PM'), '23:59');
});

test('legacy date-only midnight deadlines retain their end-of-day behavior', () => {
  const legacyMidnight = new Date('2026-12-03T17:00:00.000Z');
  assert.equal(deadlineTimeToInput(legacyMidnight), '23:59');
  assert.equal(isPhotoUploadAllowed({ uploadOpen: true, deadline: legacyMidnight }, new Date('2026-12-04T16:59:59.999Z')), true);
  assert.equal(isPhotoUploadAllowed({ uploadOpen: true, deadline: legacyMidnight }, new Date('2026-12-04T17:00:00.000Z')), false);
});

test('clearing the deadline leaves manual upload control in effect', () => {
  assert.equal(isPhotoUploadAllowed({ uploadOpen: true, deadline: null }), true);
  assert.equal(isPhotoUploadAllowed({ uploadOpen: false, deadline: null }), false);
  assert.equal(isUploadDeadlineExpired({ deadline: null }), false);
});

test('deadline timer delays are re-armed safely for far-future deadlines', () => {
  assert.equal(deadlineTimerDelayMs(60 * 24 * 60 * 60 * 1000, 0), 2_147_000_000);
  assert.equal(deadlineTimerDelayMs(10_000, 9_000), 1_001);
  assert.equal(deadlineTimerDelayMs(10_000, 10_000), 1);
  assert.equal(deadlineTimerDelayMs(10_000, 10_500), 1);
});