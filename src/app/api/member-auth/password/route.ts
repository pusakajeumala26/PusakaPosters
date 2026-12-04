import { comparePassword, hashPassword } from '@/lib/auth';
import { consumeAuthLimit, requireMemberSession } from '@/lib/member-auth';
import { db } from '@/lib/db';
import { assertSameOrigin, clientIp, HttpError, json, readJson, route } from '@/lib/http';
import { editMemberPassword } from '@/lib/validation';

export const runtime = 'nodejs';

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const session = await requireMemberSession();
  await consumeAuthLimit(`member-password:${clientIp(req)}:${session.memberId}`, 5, 15 * 60_000);

  const body = await readJson<{ currentPassword?: unknown; newPassword?: unknown }>(req);
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = editMemberPassword.parse(typeof body.newPassword === 'string' ? body.newPassword : '');
  if (!currentPassword || currentPassword.length > 72) throw new HttpError(422, 'Masukkan password saat ini.');

  const member = await db.member.findUnique({ where: { id: session.memberId }, select: { passwordHash: true } });
  if (!member || !(await comparePassword(currentPassword, member.passwordHash))) {
    throw new HttpError(401, 'Password saat ini tidak cocok.');
  }
  if (currentPassword === newPassword) throw new HttpError(422, 'Password baru harus berbeda dari password saat ini.');

  const nextHash = await hashPassword(newPassword);
  await db.$transaction(async (tx) => {
    const updated = await tx.member.updateMany({
      where: { id: session.memberId, passwordHash: member.passwordHash },
      data: { passwordHash: nextHash },
    });
    if (updated.count !== 1) throw new HttpError(409, 'Password baru saja berubah. Masuk kembali lalu coba lagi.');
    await tx.memberSession.deleteMany({ where: { memberId: session.memberId, id: { not: session.sessionId } } });
  });

  return json({ ok: true });
});
