import { requireAdmin } from '@/lib/auth';
import { APP_TZ_OFFSET_MS } from '@/lib/constants';
import { db } from '@/lib/db';
import { route } from '@/lib/http';
import { buildMemberCsv } from '@/lib/member-csv';

export const runtime = 'nodejs';

export const GET = route(async () => {
  await requireAdmin();
  const rows = await db.member.findMany({ orderBy: { createdAt: 'asc' } });
  const csv = buildMemberCsv(rows);
  const stamp = new Date(Date.now() + APP_TZ_OFFSET_MS).toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="pusakaposters-${stamp}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
});
