import { MemberAccessView } from '@/components/MemberAccessView';
import { MemberProfileView } from '@/components/MemberProfileView';
import { isAdmin } from '@/lib/auth';
import { getMemberSession } from '@/lib/member-auth';
import { getMemberProfile } from '@/lib/members';
import { getSettings } from '@/lib/settings';
import { deadlineTimeToInput, deadlineToInput } from '@/lib/photo-upload-window';
export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ edit?: string }> }){
 const [{edit},admin,session,settings]=await Promise.all([searchParams,isAdmin(),getMemberSession(),getSettings()]);
 const deadline = deadlineToInput(settings.deadline);
 const deadlineTime = deadlineTimeToInput(settings.deadline);
 if(admin||!session)return <MemberAccessView uploadOpen={settings.uploadOpen} deadline={deadline} deadlineTime={deadlineTime}/>;
 const member=await getMemberProfile(session.memberId);
 return member?<MemberProfileView member={member} autoEdit={edit==='1'} uploadOpen={settings.uploadOpen} deadline={deadline} deadlineTime={deadlineTime}/>:<MemberAccessView uploadOpen={settings.uploadOpen} deadline={deadline} deadlineTime={deadlineTime}/>;
}
