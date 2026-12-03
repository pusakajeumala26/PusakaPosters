import { formString, HttpError } from './http';
import { memberFields, newMemberFields } from './validation';

function formMemberFields(form: FormData) {
  return {
    name: formString(form.get('name')),
    countryCode: formString(form.get('countryCode')),
    phone: formString(form.get('phone')),
    gender: formString(form.get('gender')),
    quote: formString(form.get('quote')),
    university: formString(form.get('university')),
    prodi: formString(form.get('prodi')),
  };
}

function parseFields(form: FormData, schema: typeof memberFields | typeof newMemberFields) {
  const r = schema.safeParse(formMemberFields(form));
  if (!r.success) throw new HttpError(422, r.error.issues[0]?.message ?? 'Data tidak valid.');
  return r.data;
}

/** Baca & validasi field teks anggota pada edit; metadata kampus opsional untuk akun lama. */
export function parseMemberFields(form: FormData) {
  return parseFields(form, memberFields);
}

/** Baca & validasi field teks wajib pada pendaftaran anggota baru. */
export function parseNewMemberFields(form: FormData) {
  return parseFields(form, newMemberFields);
}

export const isUniqueViolation = (e: unknown) => (e as { code?: string } | null)?.code === 'P2002';
export const optionalFile = (v: FormDataEntryValue | null) => (v instanceof File && v.size > 0 ? v : null);
