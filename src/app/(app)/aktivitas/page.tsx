import { MemberAccessView } from '@/components/MemberAccessView';
import { MemberActivityView } from '@/components/MemberActivityView';
import { isAdmin } from '@/lib/auth';
import { getMemberSession } from '@/lib/member-auth';
import { getMemberProfile } from '@/lib/members';
import { getSettings } from '@/lib/settings';
import { deadlineTimeToInput, deadlineToInput } from '@/lib/photo-upload-window';

async function renderMemberAccess() {
  const settings = await getSettings();
  return (
    <MemberAccessView
      uploadOpen={settings.uploadOpen}
      deadline={deadlineToInput(settings.deadline)}
      deadlineTime={deadlineTimeToInput(settings.deadline)}
    />
  );
}

export default async function ActivityPage() {
  const [admin, session] = await Promise.all([isAdmin(), getMemberSession()]);
  if (admin || !session) return renderMemberAccess();

  const member = await getMemberProfile(session.memberId);
  return member ? <MemberActivityView member={member} /> : renderMemberAccess();
}