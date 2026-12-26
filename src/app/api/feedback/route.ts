import { after } from 'next/server';
import { normalizeAvatar } from '@/lib/feedback-avatar';
import { createFeedbackHandler } from '@/lib/feedback-handler';
import { consumeAuthLimit } from '@/lib/member-auth';
import { deliverFeedback, saveFeedback } from '@/lib/feedback-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export const POST = createFeedbackHandler({
  limit: consumeAuthLimit,
  save: async (fields, avatar) => saveFeedback(fields, await normalizeAvatar(avatar)),
  schedule: (id) => after(async () => {
    try { await deliverFeedback(id); } catch { console.error('[feedback] deliver failed'); }
  }),
});
