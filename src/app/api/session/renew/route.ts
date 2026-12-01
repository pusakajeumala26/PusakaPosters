import { requireAdmin, createAdminSession, requireSuperAdmin, createSuperAdminSession } from '@/lib/auth';
import { requireMemberSession, renewMemberSession } from '@/lib/member-auth';
import { assertSameOrigin, HttpError, json, readJson, route } from '@/lib/http';

export const runtime = 'nodejs';

type SessionKind = 'member' | 'admin' | 'super-admin';

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const body = await readJson<{ session?: unknown }>(req);
  const session = body.session as SessionKind;
  if (!['member', 'admin', 'super-admin'].includes(session)) throw new HttpError(400, 'Jenis sesi tidak valid.');

  let expiresAt: number | null = null;
  if (session === 'member') {
    const current = await requireMemberSession();
    expiresAt = await renewMemberSession(current.sessionId);
  } else if (session === 'admin') {
    await requireAdmin();
    expiresAt = await createAdminSession();
  } else {
    await requireSuperAdmin();
    expiresAt = await createSuperAdminSession();
  }
  if (!expiresAt) throw new HttpError(401, 'Sesi sudah berakhir. Silakan masuk kembali.');
  return json({ ok: true, expiresAt });
});
