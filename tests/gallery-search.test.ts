import assert from 'node:assert/strict';
import test from 'node:test';
import { filterMembersByName } from '../src/lib/gallery-search';

const members = [
  { id: '1', name: 'Muhammad Fadil Zikra' },
  { id: '2', name: 'Fathin Arifa' },
  { id: '3', name: 'Syaiful Hakim' },
];

test('gallery search matches full and partial names without case sensitivity', () => {
  assert.deepEqual(filterMembersByName(members, 'FATHIN').map((member) => member.id), ['2']);
  assert.deepEqual(filterMembersByName(members, 'hak').map((member) => member.id), ['3']);
});

test('gallery search normalizes extra spaces and diacritics', () => {
  const accented = [{ id: '4', name: 'Árĭf  Fadillah' }];
  assert.deepEqual(filterMembersByName(accented, 'arif fad'), accented);
});

test('empty gallery search returns all entries and unmatched query returns none', () => {
  assert.deepEqual(filterMembersByName(members, '  '), members);
  assert.deepEqual(filterMembersByName(members, 'tidak ada'), []);
});
