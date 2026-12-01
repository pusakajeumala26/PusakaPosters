import { clearAdminSession, clearSuperAdminSession } from '@/lib/auth';
import { clearMemberSession } from '@/lib/member-auth';
import { assertSameOrigin, json, route } from '@/lib/http';

export const runtime = 'nodejs';

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  await clearMemberSession();
  await clearAdminSession();
  await clearSuperAdminSession();
  return json({ ok: true });
});
