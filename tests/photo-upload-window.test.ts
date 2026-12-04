// @ts-nocheck -- pure date/permission rules
import assert from 'node:assert/strict';
import test from 'node:test';
import { deadlineFromInput, deadlineToInput, isPhotoUploadAllowed, isUploadDeadlineExpired } from '../src/lib/photo-upload-window';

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

test('clearing the deadline leaves manual upload control in effect', () => {
  assert.equal(isPhotoUploadAllowed({ uploadOpen: true, deadline: null }), true);
  assert.equal(isPhotoUploadAllowed({ uploadOpen: false, deadline: null }), false);
  assert.equal(isUploadDeadlineExpired({ deadline: null }), false);
});
