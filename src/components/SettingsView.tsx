'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition, type FormEvent } from 'react';
import type { MemberView, SettingsView as SettingsData } from '@/lib/types';
import { downloadPhotosZip } from '@/lib/zip-client';
import { DatePicker } from './DatePicker';
import { useToast } from './ToastProvider';
import { usePhotoUploadAllowed } from '@/lib/use-photo-upload-window';
import { deadlineTimeFromParts, deadlineTimeToParts } from '@/lib/photo-upload-window';
import { Select } from './Select';

const DEADLINE_HOUR_OPTIONS = Array.from({ length: 12 }, (_, index) => {
  const hour = String(index + 1).padStart(2, '0');
  return { value: hour, label: hour };
});
const DEADLINE_MINUTE_OPTIONS = Array.from({ length: 60 }, (_, index) => {
  const minute = String(index).padStart(2, '0');
  return { value: minute, label: minute };
});
const DEADLINE_PERIOD_OPTIONS = [
  { value: 'AM', label: 'AM' },
  { value: 'PM', label: 'PM' },
] as const;

async function patch(url: string, body: unknown, method = 'PATCH') {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error ?? 'Perubahan gagal disimpan.');
}

export function SettingsView({ settings, members }: { settings: SettingsData; members: MemberView[] }) {
  const router = useRouter();
  const toast = useToast();

  const [leting, setLeting] = useState(settings.letingName);
  const [target, setTarget] = useState(String(settings.target));
  const [deadline, setDeadline] = useState(settings.deadline);
  const [deadlineTime, setDeadlineTime] = useState(settings.deadlineTime);
  const [manualUploadOpen, setManualUploadOpen] = useState(settings.uploadOpen);
  const [busy, setBusy] = useState<string | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const deadlineStillActive = usePhotoUploadAllowed(true, deadline, deadlineTime);
  const deadlineExpired = !!deadline && !deadlineStillActive;
  const deadlineTimeParts = deadlineTimeToParts(deadlineTime);

  useEffect(() => {
    setLeting(settings.letingName);
    setTarget(String(settings.target));
    setDeadline(settings.deadline);
    setDeadlineTime(settings.deadlineTime);
    setManualUploadOpen(settings.uploadOpen);
  }, [settings]);

  async function run(key: string, fn: () => Promise<string | void>) {
    if (busy) return;
    setBusy(key);
    try {
      const message = await fn();
      if (message) toast(message);
      startRefresh(() => router.refresh());
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Terjadi kesalahan.', 'error');
    } finally {
      setBusy(null);
    }
  }

  const saveGeneral = (e: FormEvent) => {
    e.preventDefault();
    void run('general', async () => {
      await patch('/api/admin/settings', {
        letingName: leting,
        target: Number(target),
        deadline: deadline || null,
        deadlineTime,
      });
      return 'Pengaturan leting disimpan';
    });
  };

  const toggleOpen = () =>
    run('open', async () => {
      await patch('/api/admin/settings', { uploadOpen: !settings.uploadOpen });
      setManualUploadOpen(!settings.uploadOpen);
      return settings.uploadOpen ? 'Upload ditutup' : 'Upload dibuka';
    });

  const exportZip = () =>
    run('zip', async () => {
      const n = await downloadPhotosZip(members);
      return `${n} foto dan data anggota CSV masuk ZIP`;
    });

  return (
    <div className={refreshing ? 'sets is-pending' : 'sets'} aria-busy={refreshing}>
      <form className="card" onSubmit={saveGeneral}>
        <h3>Leting</h3>
        <p>Dipakai di topbar dan tracking card.</p>
        <div className="field">
          <label className="lbl" htmlFor="s-let">
            Nama leting
          </label>
          <input id="s-let" className="inp" value={leting} onChange={(e) => setLeting(e.target.value)} maxLength={60} />
        </div>
        <div className="two">
          <div className="field">
            <label className="lbl" htmlFor="s-tg">
              Target anggota
            </label>
            <div className="number-control">
            <button type="button" className="stepper" aria-label="Kurangi target anggota" onClick={() => setTarget((n) => String(Math.max(1, Number(n || 1) - 1)))}>−</button>
            <input
              id="s-tg"
              className="inp num"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
            <button type="button" className="stepper" aria-label="Tambah target anggota" onClick={() => setTarget((n) => String(Math.min(5000, Number(n || 0) + 1)))}>+</button>
            </div>
          </div>
          <div className="field">
            <label className="lbl" htmlFor="s-dl">
              Tenggat upload
            </label>
            <DatePicker id="s-dl" value={deadline} onChange={setDeadline} />
          </div>
        </div>
        <div className="deadline-time-field">
          <span className="lbl">Waktu tenggat (WIB)</span>
          <div className="deadline-time-fields">
            <div className="field">
              <label className="lbl" htmlFor="s-dl-hour">Jam</label>
              <Select
                id="s-dl-hour"
                className="inp"
                value={deadlineTimeParts.hour}
                onChange={(value) => setDeadlineTime(deadlineTimeFromParts(value, deadlineTimeParts.minute, deadlineTimeParts.period))}
                options={DEADLINE_HOUR_OPTIONS}
                disabled={!deadline}
              />
            </div>
            <div className="field">
              <label className="lbl" htmlFor="s-dl-minute">Menit</label>
              <Select
                id="s-dl-minute"
                className="inp"
                value={deadlineTimeParts.minute}
                onChange={(value) => setDeadlineTime(deadlineTimeFromParts(deadlineTimeParts.hour, value, deadlineTimeParts.period))}
                options={DEADLINE_MINUTE_OPTIONS}
                disabled={!deadline}
              />
            </div>
            <div className="field">
              <label className="lbl" htmlFor="s-dl-period">AM/PM</label>
              <Select
                id="s-dl-period"
                className="inp"
                value={deadlineTimeParts.period}
                onChange={(value) => setDeadlineTime(deadlineTimeFromParts(deadlineTimeParts.hour, deadlineTimeParts.minute, value as 'AM' | 'PM'))}
                options={DEADLINE_PERIOD_OPTIONS}
                disabled={!deadline}
              />
            </div>
          </div>
          <span className="hint">Upload terkunci setelah menit yang dipilih berakhir.</span>
        </div>
        <button type="submit" className="btn primary" disabled={!!busy}>
          {busy === 'general' ? 'Menyimpan…' : 'Simpan'}
        </button>
      </form>

      <section className="card">
        <h3>Upload</h3>
        <p>Atur kapan anggota baru boleh mendaftar dan mengirim foto.</p>
        <div className="switch-row">
          <div>
            <b id="open-l">Terima upload baru</b>
            <span>{deadlineExpired
              ? 'Tenggat telah lewat. Pendaftaran dan penggantian foto terkunci otomatis. Atur tanggal baru untuk membukanya kembali.'
              : !manualUploadOpen
                ? 'Upload ditutup manual. Buka tombol ini dan pastikan tenggat belum lewat untuk menerima foto.'
                : deadline
                  ? `Upload terbuka sampai ${new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(`${deadline}T12:00:00+07:00`))} pukul ${deadlineTime} WIB.`
                  : 'Upload terbuka tanpa tenggat otomatis.'}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={manualUploadOpen}
            aria-labelledby="open-l"
            className={manualUploadOpen ? 'switch on' : 'switch'}
            onClick={toggleOpen}
            disabled={!!busy}
          >
            <i />
          </button>
        </div>
        <div className="field">
          <span className="lbl">Ekspor data</span>
          <div className="two">
            <a className="btn ghost" href="/api/admin/export" download>
              Ekspor CSV
            </a>
            <button type="button" className="btn ghost" onClick={exportZip} disabled={!!busy}>
              {busy === 'zip' ? 'Menyiapkan…' : 'Semua foto (ZIP)'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
