'use client';

import { useEffect, useState } from 'react';
import { deadlineTimerDelayMs } from './photo-upload-window';

/** Mirrors the server's date-only WIB deadline and locks an already-open UI on time. */
export function usePhotoUploadAllowed(manualOpen: boolean, deadline: string, deadlineTime = '23:59'): boolean {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!deadline) return;
    const expiresAt = new Date(deadline + 'T' + deadlineTime + ':59.999+07:00').getTime();
    let timer: number | undefined;
    const checkDeadline = () => {
      const current = Date.now();
      setNow(current);
      if (current <= expiresAt) {
        timer = window.setTimeout(checkDeadline, deadlineTimerDelayMs(expiresAt, current));
      }
    };
    timer = window.setTimeout(checkDeadline, deadlineTimerDelayMs(expiresAt));
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [deadline, deadlineTime]);

  const expired = deadline !== '' && now > new Date(deadline + 'T' + deadlineTime + ':59.999+07:00').getTime();
  return manualOpen && !expired;
}