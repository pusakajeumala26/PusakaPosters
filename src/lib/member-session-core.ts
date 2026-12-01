export type MemberSessionExpiryRecord = { expiresAt: Date; createdAt: Date };

export function getMemberSessionExpiry(session: MemberSessionExpiryRecord, maxAgeSeconds: number) {
  return Math.min(session.expiresAt.getTime(), session.createdAt.getTime() + maxAgeSeconds * 1000);
}

export function isMemberSessionActive(session: MemberSessionExpiryRecord, maxAgeSeconds: number, now = Date.now()) {
  return getMemberSessionExpiry(session, maxAgeSeconds) > now;
}

/** Shared read/cleanup decision. Mutation callbacks are only supplied by the cleanup Route Handler. */
export async function clearInvalidSessionCookie<T extends MemberSessionExpiryRecord>({
  token,
  findSession,
  deleteSession,
  clearCookie,
  maxAgeSeconds,
  now = Date.now(),
}: {
  token: string | undefined;
  findSession: (token: string) => Promise<T | null>;
  deleteSession: (token: string, session: T) => Promise<void>;
  clearCookie: () => void | Promise<void>;
  maxAgeSeconds: number;
  now?: number;
}) {
  if (!token) return false;
  if (token.length > 100) {
    await clearCookie();
    return true;
  }
  const session = await findSession(token);
  if (session && isMemberSessionActive(session, maxAgeSeconds, now)) return false;
  if (session) await deleteSession(token, session);
  await clearCookie();
  return true;
}
