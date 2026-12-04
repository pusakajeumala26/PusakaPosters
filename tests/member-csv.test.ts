import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMemberCsv } from '../src/lib/member-csv';

test('member manifest CSV contains member details, paths, and spreadsheet-safe values', () => {
  const csv = buildMemberCsv([{
    name: '=HYPERLINK("https://example.com")',
    university: 'Universitas Pusaka',
    prodi: 'Teknik Informatika',
    gender: 'P',
    countryCode: '+62',
    phone: '81234567890',
    quote: 'Satu langkah, "satu tujuan"',
    status: 'MASUK',
    createdAt: '2026-12-01T10:00:00.000Z',
    folder: 'anggota/raisa',
    originalPath: 'anggota/raisa/revisions/foto-original.webp',
    cutoutPath: 'anggota/raisa/revisions/foto-cutout.png',
  }]);

  assert.ok(csv.startsWith('\uFEFF"Nama"'));
  assert.ok(csv.includes("'=HYPERLINK("));
  assert.ok(csv.includes('"Universitas Pusaka","Teknik Informatika","Wanita"'));
  assert.ok(csv.includes('"Kode negara","No HP","WhatsApp","Subjek"'));
  assert.ok(csv.includes('"Wanita","62","812-3456-7890","=HYPERLINK(""https://wa.me/6281234567890"",""812-3456-7890"")","Satu langkah, ""satu tujuan"""'));
  assert.ok(csv.includes('"Foto masuk","2026-12-01 17:00","anggota/raisa"'));
  assert.ok(csv.includes('"anggota/raisa/revisions/foto-original.webp","anggota/raisa/revisions/foto-cutout.png"'));
  assert.ok(csv.endsWith('\r\n'));
});
