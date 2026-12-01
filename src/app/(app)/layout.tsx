import { AppShell } from '@/components/AppShell';
import { AppStage } from '@/components/AppStage';
import { getAdminSessionExpiry, getSuperSessionExpiry } from '@/lib/auth';
import { getMemberSession, hasMemberSessionCookie } from '@/lib/member-auth';
import { getSettings } from '@/lib/settings';
import type { SessionExpiry } from '@/components/SessionExpiryModal';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [settings, adminExpiry, superAdminExpiry, memberSession, hasMemberCookie] = await Promise.all([getSettings(), getAdminSessionExpiry(), getSuperSessionExpiry(), getMemberSession(), hasMemberSessionCookie()]);
  const sessions: SessionExpiry[] = [
    ...(memberSession ? [{ kind: 'member' as const, expiresAt: memberSession.expiresAt }] : []),
    ...(adminExpiry ? [{ kind: 'admin' as const, expiresAt: adminExpiry }] : []),
    ...(superAdminExpiry ? [{ kind: 'super-admin' as const, expiresAt: superAdminExpiry }] : []),
  ];
  return (
    <AppStage><AppShell letingName={settings.letingName} admin={!!adminExpiry} superAdmin={!!superAdminExpiry} member={memberSession ? { name: memberSession.member.name } : null} sessions={sessions} clearInvalidMemberCookie={hasMemberCookie && !memberSession}>{children}</AppShell></AppStage>
  );
}
