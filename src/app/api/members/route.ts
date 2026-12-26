import { randomUUID } from 'node:crypto';
import { hashPassword, requireAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { assertSameOrigin, clientIp, formString, HttpError, json, route } from '@/lib/http';
import { normalizeToPng, normalizeToWebp } from '@/lib/image-server';
import { isUniqueViolation, optionalFile, parseNewMemberFields } from '@/lib/member-input';
import { loadSettings } from '@/lib/settings';
import { isPhotoUploadAllowed } from '@/lib/photo-upload-window';
import { slugify } from '@/lib/slug';
import { removePaths, uploadPng, uploadWebp } from '@/lib/supabase';
import { newMemberPassword } from '@/lib/validation';
import { listMembers } from '@/lib/members';
import { consumeAuthLimit } from '@/lib/member-auth';

export const runtime = 'nodejs';
export const maxDuration = 30;

/** The complete member directory is restricted to admins. */
export const GET = route(async () => {
  await requireAdmin();
  return Response.json({ members: await listMembers() }, { headers: { 'Cache-Control': 'private, no-store, max-age=0', Vary: 'Cookie' } });
});

/**
 * Anggota upload data baru.
 * multipart/form-data: name, countryCode, phone, gender, password,
 *   original (WebP), cutout (PNG alpha tanpa latar, opsional jika model gagal).
 * File disimpan di bucket: <folder-anggota>/original.webp dan <folder-anggota>/cutout.png
 */
export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  await requireAdmin();
  await consumeAuthLimit(`upload:${clientIp(req)}`, 10, 10 * 60_000);

  const settings = await loadSettings();
  if (!isPhotoUploadAllowed(settings)) throw new HttpError(403, 'Pendaftaran dan upload foto sedang ditutup. Hubungi panitia untuk informasi tenggat.');

  const form = await req.formData();
  const fields = parseNewMemberFields(form);
  const password = newMemberPassword.safeParse(formString(form.get('password')));
  if (!password.success) throw new HttpError(422, password.error.issues[0]?.message ?? 'Password tidak valid.');

  const original = await normalizeToWebp(form.get('original'), 'Foto');
  const cutoutFile = optionalFile(form.get('cutout'));
  const cutout = cutoutFile ? await normalizeToPng(cutoutFile, 'Foto tanpa latar') : null;

  const exists = await db.member.findUnique({
    where: { countryCode_phone: { countryCode: fields.countryCode, phone: fields.phone } },
    select: { id: true },
  });
  if (exists) throw new HttpError(409, 'Nomor ini sudah terdaftar. Buka kartumu lalu pilih edit jika ingin mengubah data.');

  const id = randomUUID();
  const folder = `${slugify(fields.name)}-${id.slice(0, 8)}`;
  const originalPath = `${folder}/original.webp`;
  const cutoutPath = cutout ? `${folder}/cutout.png` : null;
  const passwordHash = await hashPassword(password.data);

  // Re-check immediately before the first storage write so lengthy image
  // processing cannot carry a new upload past the configured deadline.
  if (!isPhotoUploadAllowed(await loadSettings())) throw new HttpError(403, 'Tenggat upload telah tercapai. Pendaftaran dan upload foto ditutup.');

  try {
    await uploadWebp(originalPath, original);
    if (cutout && cutoutPath) await uploadPng(cutoutPath, cutout);
    await db.member.create({
      data: {
        id,
        folder,
        name: fields.name,
        countryCode: fields.countryCode,
        phone: fields.phone,
        quote: '',
        gender: fields.gender,
        university: fields.university,
        prodi: fields.prodi,
        passwordHash,
        originalPath,
        cutoutPath,
      },
    });
  } catch (e) {
    // Jangan tinggalkan file yatim di storage jika penyimpanan ke database gagal.
    await removePaths([originalPath, ...(cutoutPath ? [cutoutPath] : [])]).catch(() => {});
    if (isUniqueViolation(e)) throw new HttpError(409, 'Nomor ini sudah terdaftar.');
    throw e;
  }

  return json({ ok: true, id }, 201);
});
