import assert from 'node:assert/strict';
import test from 'node:test';
import { memberFields, newMemberFields } from '../src/lib/validation';

const base = { name: 'Raisa Putri', countryCode: '+62', phone: '81234567890', gender: 'P', quote: '' };

test('registration requires university and prodi', () => {
  assert.equal(newMemberFields.safeParse(base).success, false);
  assert.equal(newMemberFields.safeParse({ ...base, university: 'Universitas Pusaka' }).success, false);
  assert.equal(newMemberFields.safeParse({ ...base, university: 'Universitas Pusaka', prodi: 'Informatika' }).success, true);
});

test('editing an existing member allows blank university and prodi', () => {
  const parsed = memberFields.safeParse({ ...base, university: '', prodi: '' });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.university, null);
    assert.equal(parsed.data.prodi, null);
  }
});

test('registration trims education fields and enforces length limits', () => {
  const parsed = newMemberFields.safeParse({ ...base, university: ' Universitas Pusaka ', prodi: ' Informatika ' });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.university, 'Universitas Pusaka');
    assert.equal(parsed.data.prodi, 'Informatika');
  }
  assert.equal(newMemberFields.safeParse({ ...base, university: 'U'.repeat(121), prodi: 'Informatika' }).success, false);
});
