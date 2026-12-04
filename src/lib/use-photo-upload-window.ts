'use client';

import { useEffect, useState } from 'react';

/** Mirrors the server's date-only WIB deadline and locks an already-open UI on time. */
export function usePhotoUploadAllowed(manualOpen: boolean, deadline: string, deadlineTime = '23:59'): boolean {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!deadline) return;
    const expiresAt = new Date(`${deadline}T${deadlineTime}:59.999+07:00`).getTime();
    const remaining = expiresAt - Date.now();
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, remaining) + 1);
    return () => window.clearTimeout(timer);
  }, [deadline, deadlineTime]);

  const expired = deadline !== '' && now > new Date(`${deadline}T${deadlineTime}:59.999+07:00`).getTime();
  return manualOpen && !expired;
}
