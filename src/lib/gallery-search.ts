import type { MemberView } from './types';

/** Search all admin gallery entries by member name, ignoring case and accents. */
export function filterMembersByName<T extends Pick<MemberView, 'name'>>(members: readonly T[], query: string): T[] {
  const normalizedQuery = normalizeName(query);
  if (!normalizedQuery) return [...members];
  return members.filter((member) => normalizeName(member.name).includes(normalizedQuery));
}

function normalizeName(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('id').trim().replace(/\s+/g, ' ');
}
