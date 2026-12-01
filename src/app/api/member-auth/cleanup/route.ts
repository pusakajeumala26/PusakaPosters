import { clearInvalidMemberSessionCookie } from '@/lib/member-auth';
import { assertSameOrigin, json, route } from '@/lib/http';

export const runtime = 'nodejs';

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const cleared = await clearInvalidMemberSessionCookie();
  return json({ ok: true, cleared });
});
