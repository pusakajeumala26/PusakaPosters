import { APP_TZ_OFFSET_MS } from './constants';

export type PhotoUploadWindow = {
  uploadOpen: boolean;
  deadline: Date | null;
};

function dateParts(deadline: Date): { date: string; time: string } {
  const local = new Date(deadline.getTime() + APP_TZ_OFFSET_MS).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

function effectiveDeadline(deadline: Date): Date {
  const local = new Date(deadline.getTime() + APP_TZ_OFFSET_MS);
  // Values written before time selection represented a date-only deadline at
  // 00:00 WIB. Keep those legacy settings valid through that date.
  if (local.getUTCHours() === 0 && local.getUTCMinutes() === 0 && local.getUTCSeconds() === 0 && local.getUTCMilliseconds() === 0) {
    return new Date(`${local.toISOString().slice(0, 10)}T23:59:59.999+07:00`);
  }
  return deadline;
}

/** The chosen minute remains valid through its final millisecond in WIB. */
export function deadlineFromInput(yyyyMmDd: string, hhMm = '23:59'): Date {
  return new Date(`${yyyyMmDd}T${hhMm}:59.999+07:00`);
}

const MAX_DEADLINE_TIMER_DELAY_MS = 2_147_000_000;

/** Cap scheduled checks below browser timer overflow; the hook rechecks long deadlines in chunks. */
export function deadlineTimerDelayMs(deadlineTimeMs: number, nowMs = Date.now()): number {
  return Math.min(Math.max(deadlineTimeMs - nowMs + 1, 1), MAX_DEADLINE_TIMER_DELAY_MS);
}

export function isPhotoUploadAllowed(settings: PhotoUploadWindow, now = new Date()): boolean {
  return settings.uploadOpen && (!settings.deadline || effectiveDeadline(settings.deadline).getTime() >= now.getTime());
}

export function isUploadDeadlineExpired(settings: Pick<PhotoUploadWindow, 'deadline'>, now = new Date()): boolean {
  return !!settings.deadline && effectiveDeadline(settings.deadline).getTime() < now.getTime();
}

export function deadlineToInput(deadline: Date | null): string {
  return deadline ? dateParts(deadline).date : '';
}

export function deadlineTimeToInput(deadline: Date | null): string {
  if (!deadline) return '23:59';
  const parts = dateParts(deadline);
  return parts.time === '00:00' && effectiveDeadline(deadline).getTime() !== deadline.getTime() ? '23:59' : parts.time;
}

export type DeadlineTimePeriod = 'AM' | 'PM';

export function deadlineTimeToParts(value: string): { hour: string; minute: string; period: DeadlineTimePeriod } {
  const [rawHour = '23', minute = '59'] = value.split(':');
  const hour24 = Number(rawHour);
  const hour12 = hour24 % 12 || 12;
  return {
    hour: String(hour12).padStart(2, '0'),
    minute,
    period: hour24 >= 12 ? 'PM' : 'AM',
  };
}

export function deadlineTimeFromParts(hour: string, minute: string, period: DeadlineTimePeriod): string {
  const hour12 = Number(hour) % 12;
  const hour24 = period === 'PM' ? hour12 + 12 : hour12;
  return `${String(hour24).padStart(2, '0')}:${minute}`;
}
