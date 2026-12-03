import { APP_TZ_OFFSET_MS } from './constants';
import { GENDER_LABELS, type Gender, type PosterStatus } from './types';

export type MemberCsvRow = {
  name: string;
  university: string | null;
  prodi: string | null;
  gender: Gender;
  countryCode: string;
  phone: string;
  quote: string;
  status: PosterStatus;
  createdAt: Date | string;
  folder: string;
  originalPath: string | null;
  cutoutPath: string | null;
};

const HEADER = [
  'Nama', 'Universitas', 'Prodi', 'Gender', 'Kode negara', 'No HP (internasional)', 'Subjek',
  'Status poster', 'Diupload (WIB)', 'Folder storage', 'Foto asli', 'Foto tanpa latar',
];

const STATUS_LABEL: Record<PosterStatus, string> = {
  MASUK: 'Foto masuk', DESAIN: 'Didesain', SIAP: 'Siap posting', POSTING: 'Terposting',
};

/** Escape CSV fields and neutralize formula-like user input for spreadsheet apps. */
function cell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function wib(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return new Date(date.getTime() + APP_TZ_OFFSET_MS).toISOString().slice(0, 16).replace('T', ' ');
}

export function buildMemberCsv(rows: MemberCsvRow[]) {
  const records = rows.map((member) => [
    member.name,
    member.university ?? '',
    member.prodi ?? '',
    GENDER_LABELS[member.gender],
    member.countryCode.replace('+', ''),
    `${member.countryCode.replace('+', '')}${member.phone}`,
    member.quote,
    STATUS_LABEL[member.status],
    wib(member.createdAt),
    member.folder,
    member.originalPath ?? '',
    member.cutoutPath ?? '',
  ].map(cell).join(','));

  return `\uFEFF${[HEADER.map(cell).join(','), ...records].join('\r\n')}\r\n`;
}
