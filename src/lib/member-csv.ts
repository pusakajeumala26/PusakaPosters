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
  'Nama', 'Universitas', 'Prodi', 'Gender', 'Kode negara', 'No HP', 'WhatsApp', 'Subjek',
  'Status poster', 'Diupload (WIB)', 'Folder storage', 'Foto asli', 'Foto tanpa latar',
];

const STATUS_LABEL: Record<PosterStatus, string> = {
  MASUK: 'Foto masuk', DESAIN: 'Didesain', SIAP: 'Siap posting', POSTING: 'Terposting',
};

/** Escape CSV fields and neutralize formula-like user input for spreadsheet apps. */
function cell(value: string, allowGeneratedFormula = false) {
  const safe = !allowGeneratedFormula && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** A spreadsheet formula built only from normalized phone digits, never user text. */
function whatsappCell(countryCode: string, phone: string) {
  const code = countryCode.replace(/\D/g, '');
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  if (!code || digits.length < 8 || digits.length > 15) return '';
  const display = formatPhone(digits);
  return `=HYPERLINK("https://wa.me/${code}${digits}","${display}")`;
}

/** Formats a normalized national number as text so Excel won't use scientific notation. */
function formatPhone(digits: string) {
  const groups = [digits.slice(0, 3), digits.slice(3, 7)];
  for (let i = 7; i < digits.length; i += 4) groups.push(digits.slice(i, i + 4));
  return groups.filter(Boolean).join('-');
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
    member.countryCode.replace(/\D/g, ''),
    formatPhone(member.phone.replace(/\D/g, '').replace(/^0+/, '')),
    whatsappCell(member.countryCode, member.phone),
    member.quote,
    STATUS_LABEL[member.status],
    wib(member.createdAt),
    member.folder,
    member.originalPath ?? '',
    member.cutoutPath ?? '',
  ].map((value, index) => cell(value, index === 6)).join(','));

  return `\uFEFF${[HEADER.map((value) => cell(value)).join(','), ...records].join('\r\n')}\r\n`;
}
