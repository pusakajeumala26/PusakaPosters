// @ts-nocheck -- test runtime scenarios for storage/DB compensation
import assert from 'node:assert/strict';
import test from 'node:test';
import { commitMemberPhotoUpdate } from '../src/lib/member-photo-update';

const currentPaths = { originalPath: 'member/original.webp', cutoutPath: 'member/cutout.png' };
const original = Buffer.from('new original');
const cutout = Buffer.from('new cutout');

test('DB update failure removes staged versions and keeps existing photo objects', async () => {
  const events = [];
  const removed = [];
  await assert.rejects(() => commitMemberPhotoUpdate({
    folder: 'member', currentPaths, original, cutout,
    createRevisionId: () => 'revision-1',
    uploadWebp: async (path) => { events.push(`upload:${path}`); },
    uploadPng: async (path) => { events.push(`upload:${path}`); },
    removePaths: async (paths) => { events.push('remove'); removed.push(...paths); },
    readMemberPaths: async () => currentPaths,
    updateMember: async (next) => { events.push('db'); assert.notEqual(next.originalPath, currentPaths.originalPath); throw new Error('simulated database failure'); },
  }), /simulated database failure/);

  assert.deepEqual(events.slice(0, 3), [
    'upload:member/revisions/revision-1-original.webp',
    'upload:member/revisions/revision-1-cutout.png',
    'db',
  ]);
  assert.deepEqual(removed, [
    'member/revisions/revision-1-original.webp',
    'member/revisions/revision-1-cutout.png',
  ]);
  assert.ok(!removed.includes(currentPaths.originalPath));
  assert.ok(!removed.includes(currentPaths.cutoutPath));
});

test('ambiguous DB response preserves new files when the DB confirms they were committed', async () => {
  const events = [];
  const next = await commitMemberPhotoUpdate({
    folder: 'member', currentPaths, original, cutout,
    createRevisionId: () => 'revision-committed',
    uploadWebp: async () => { events.push('upload-original'); },
    uploadPng: async () => { events.push('upload-cutout'); },
    removePaths: async (paths) => { events.push(`remove:${paths.join(',')}`); },
    updateMember: async () => { throw new Error('response lost after commit'); },
    readMemberPaths: async () => ({
      originalPath: 'member/revisions/revision-committed-original.webp',
      cutoutPath: 'member/revisions/revision-committed-cutout.png',
    }),
  });

  assert.deepEqual(next, {
    originalPath: 'member/revisions/revision-committed-original.webp',
    cutoutPath: 'member/revisions/revision-committed-cutout.png',
  });
  assert.deepEqual(events, [
    'upload-original',
    'upload-cutout',
    'remove:member/original.webp,member/cutout.png',
  ]);
});

test('ambiguous DB response preserves staged files if the DB cannot be checked', async () => {
  const removed = [];
  await assert.rejects(() => commitMemberPhotoUpdate({
    folder: 'member', currentPaths, original, cutout,
    createRevisionId: () => 'revision-unknown',
    uploadWebp: async () => {},
    uploadPng: async () => {},
    removePaths: async (paths) => { removed.push(...paths); },
    updateMember: async () => { throw new Error('response lost'); },
    readMemberPaths: async () => { throw new Error('DB unavailable'); },
  }), /response lost/);

  assert.deepEqual(removed, []);
});

test('partial storage upload failure compensates every attempted new object without touching DB or old files', async () => {
  const removed = [];
  let updateCalled = false;
  await assert.rejects(() => commitMemberPhotoUpdate({
    folder: 'member', currentPaths, original, cutout,
    createRevisionId: () => 'revision-2',
    uploadWebp: async () => {},
    uploadPng: async () => { throw new Error('simulated PNG upload failure'); },
    removePaths: async (paths) => { removed.push(...paths); },
    updateMember: async () => { updateCalled = true; },
  }), /simulated PNG upload failure/);

  assert.equal(updateCalled, false);
  assert.deepEqual(removed, [
    'member/revisions/revision-2-original.webp',
    'member/revisions/revision-2-cutout.png',
  ]);
  assert.ok(!removed.includes(currentPaths.originalPath));
  assert.ok(!removed.includes(currentPaths.cutoutPath));
});

test('old photos are removed only after DB points to the new paths', async () => {
  const events = [];
  const next = await commitMemberPhotoUpdate({
    folder: 'member', currentPaths, original, cutout: null,
    createRevisionId: () => 'revision-3',
    uploadWebp: async () => { events.push('upload'); },
    uploadPng: async () => assert.fail('no cutout upload expected'),
    removePaths: async (paths) => { events.push(`remove:${paths.join(',')}`); },
    updateMember: async (paths) => { events.push('db'); assert.equal(paths.cutoutPath, null); },
  });

  assert.deepEqual(next, { originalPath: 'member/revisions/revision-3-original.webp', cutoutPath: null });
  assert.deepEqual(events, ['upload', 'db', 'remove:member/original.webp,member/cutout.png']);
});
