import { randomBytes } from 'node:crypto';
import { hashPassword, requireSuperAdmin } from '@/lib/auth';
import { consumeAuthLimit } from '@/lib/member-auth';
import { db } from '@/lib/db';
import { assertSameOrigin, clientIp, HttpError, readJson, route } from '@/lib/http';

export const runtime = 'nodejs';

export const GET = route(async () => {
  await requireSuperAdmin();
  const members = await db.member.findMany({
    select: { id: true, name: true, countryCode: true, phone: true },
    orderBy: { name: 'asc' },
    take: 1000,
  });
  return Response.json({ members }, { headers: { 'Cache-Control': 'private, no-store' } });
});

/** Resets to a random one-time password; only its hash is persisted. */
export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  await requireSuperAdmin();
  await consumeAuthLimit(`super-admin-member-reset:${clientIp(req)}`, 10, 15 * 60_000);
  const body = await readJson<{ memberId?: unknown }>(req);
  const memberId = typeof body.memberId === 'string' ? body.memberId : '';
  if (!memberId || memberId.length > 64) throw new HttpError(422, 'Pilih anggota yang akan direset.');

  const temporaryPassword = randomBytes(18).toString('base64url');
  const passwordHash = await hashPassword(temporaryPassword);
  try {
    await db.$transaction(async (tx) => {
      await tx.member.update({ where: { id: memberId }, data: { passwordHash } });
      await tx.memberSession.deleteMany({ where: { memberId } });
    });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2025') {
      throw new HttpError(404, 'Anggota tidak ditemukan. Muat ulang daftar anggota.');
    }
    throw error;
  }

  return Response.json({ ok: true, temporaryPassword }, { headers: { 'Cache-Control': 'private, no-store' } });
});
