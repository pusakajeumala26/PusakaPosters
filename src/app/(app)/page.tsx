import { AdminDashboardView } from '@/components/AdminDashboardView';
import { MemberAccessView } from '@/components/MemberAccessView';
import { MemberProfileView } from '@/components/MemberProfileView';
import { isAdmin } from '@/lib/auth';
import { getMemberSession } from '@/lib/member-auth';
import { getMemberProfile } from '@/lib/members';
import { getAdminDashboardData } from '@/lib/admin-dashboard';
import { getSettings } from '@/lib/settings';
import { deadlineTimeToInput, deadlineToInput } from '@/lib/photo-upload-window';

export default async function HomePage() {
 const [admin,session,settings]=await Promise.all([isAdmin(),getMemberSession(),getSettings()]);
 if(admin) return <AdminDashboardView {...await getAdminDashboardData()} />;
 const deadline = deadlineToInput(settings.deadline);
 const deadlineTime = deadlineTimeToInput(settings.deadline);
 if(session){const member=await getMemberProfile(session.memberId);if(member)return <MemberProfileView member={member} uploadOpen={settings.uploadOpen} deadline={deadline} deadlineTime={deadlineTime}/>;}
 return <MemberAccessView uploadOpen={settings.uploadOpen} deadline={deadline} deadlineTime={deadlineTime}/>;
}
