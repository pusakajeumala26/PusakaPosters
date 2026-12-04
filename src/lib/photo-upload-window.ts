import { APP_TZ_OFFSET_MS } from './constants';

export type PhotoUploadWindow = {
  uploadOpen: boolean;
  deadline: Date | null;
};

/** A deadline entered as a date remains valid through 23:59:59.999 WIB. */
export function deadlineFromInput(yyyyMmDd: string): Date {
  return new Date(`${yyyyMmDd}T23:59:59.999+07:00`);
}

export function isPhotoUploadAllowed(settings: PhotoUploadWindow, now = new Date()): boolean {
  return settings.uploadOpen && (!settings.deadline || settings.deadline.getTime() >= now.getTime());
}

export function isUploadDeadlineExpired(settings: Pick<PhotoUploadWindow, 'deadline'>, now = new Date()): boolean {
  return !!settings.deadline && settings.deadline.getTime() < now.getTime();
}

export function deadlineToInput(deadline: Date | null): string {
  return deadline ? new Date(deadline.getTime() + APP_TZ_OFFSET_MS).toISOString().slice(0, 10) : '';
}
