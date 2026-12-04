import { checkAdmin, hashPassword, isSuperAdmin } from '@/lib/auth';
import { createMemberSession, requireMemberSession, revokeMemberSessions } from '@/lib/member-auth';
import { db } from '@/lib/db';
import { assertSameOrigin, formString, HttpError, json, route } from '@/lib/http';
import { normalizeToPng, normalizeToWebp } from '@/lib/image-server';
import { isUniqueViolation, optionalFile, parseMemberFields } from '@/lib/member-input';
import { removePaths, uploadPng, uploadWebp } from '@/lib/supabase';
import { commitMemberPhotoUpdate } from '@/lib/member-photo-update';
import { editMemberPassword } from '@/lib/validation';
import { loadSettings } from '@/lib/settings';
import { isPhotoUploadAllowed } from '@/lib/photo-upload-window';

export const runtime = 'nodejs';
export const maxDuration = 30;

type Ctx = { params: Promise<{ id: string }> };

/**
 * Edit data anggota. Admin can edit anyone; member sessions are strictly owner-scoped.
 * Foto opsional; jika foto baru dikirim
 * tanpa cutout, cutout lama dihapus supaya tidak tertinggal foto orang lain/lama.
 */
export const PATCH = route(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const admin = await checkAdmin();
  if (!admin) {
    const session = await requireMemberSession();
    if (session.memberId !== id) throw new HttpError(404, 'Data tidak ditemukan.');
  }

  const member = await db.member.findUnique({ where: { id } });
  if (!member) throw new HttpError(404, 'Data tidak ditemukan.');
  const form = await req.formData();

  const fields = parseMemberFields(form);
  const newPw = formString(form.get('password'));
  if (newPw && !(await isSuperAdmin())) throw new HttpError(403, 'Reset password anggota hanya dapat dilakukan super-admin.');
  const passwordHash = newPw ? await hashPassword(editMemberPassword.parse(newPw)) : undefined;

  const clash = await db.member.findFirst({
    where: { countryCode: fields.countryCode, phone: fields.phone, NOT: { id } },
    select: { id: true },
  });
  if (clash) throw new HttpError(409, 'Nomor ini sudah dipakai anggota lain.');

  const originalFile = optionalFile(form.get('original'));
  const cutoutFile = optionalFile(form.get('cutout'));
  if ((originalFile || cutoutFile) && !isPhotoUploadAllowed(await loadSettings())) {
    throw new HttpError(403, 'Tenggat penggantian foto telah tercapai. Data profil masih dapat diperbarui tanpa mengganti foto.');
  }
  const original = originalFile ? await normalizeToWebp(originalFile, 'Foto') : null;
  const cutout = cutoutFile ? await normalizeToPng(cutoutFile, 'Foto tanpa latar') : null;

  if ((original || cutout) && !isPhotoUploadAllowed(await loadSettings())) {
    throw new HttpError(403, 'Tenggat penggantian foto telah tercapai. Data profil masih dapat diperbarui tanpa mengganti foto.');
  }

  try {
    await commitMemberPhotoUpdate({
      folder: member.folder,
      currentPaths: { originalPath: member.originalPath, cutoutPath: member.cutoutPath },
      original,
      cutout,
      uploadWebp,
      uploadPng,
      removePaths,
      readMemberPaths: async () => {
        const current = await db.member.findUnique({ where: { id }, select: { originalPath: true, cutoutPath: true } });
        return current ? { originalPath: current.originalPath, cutoutPath: current.cutoutPath } : null;
      },
      updateMember: async (paths) => {
        const result = await db.member.updateMany({
          where: { id, updatedAt: member.updatedAt },
          data: {
            name: fields.name,
            countryCode: fields.countryCode,
            phone: fields.phone,
            gender: fields.gender,
            quote: fields.quote,
            university: fields.university,
            prodi: fields.prodi,
            originalPath: paths.originalPath,
            cutoutPath: paths.cutoutPath,
            ...(passwordHash ? { passwordHash } : {}),
          },
        });
        if (result.count !== 1) throw new HttpError(409, 'Data anggota baru saja berubah. Muat ulang halaman lalu coba lagi.');
      },
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new HttpError(409, 'Nomor ini sudah dipakai anggota lain.');
    throw e;
  }

  if (passwordHash) {
    await revokeMemberSessions(id);
    if (!admin) await createMemberSession(id);
  }
  return json({ ok: true });
});
