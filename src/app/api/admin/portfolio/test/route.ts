import { requireSuperAdmin } from '@/lib/auth';
import { getPortfolioStatus, runConnectionTest } from '@/lib/feedback-service';
import { assertSameOrigin, json, route } from '@/lib/http';
import { consumeAuthLimit } from '@/lib/member-auth';

export const runtime = 'nodejs';
export const maxDuration = 30;

/** Tes read-only (tools/list): tidak membuat testimoni di portfolio. */
export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  await requireSuperAdmin();
  await consumeAuthLimit('portfolio-test', 10, 60_000);
  const result = await runConnectionTest();
  return json({ result, status: await getPortfolioStatus() });
});
