'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { editMemberPassword } from '@/lib/validation';
import { IconLock } from './icons';
import { useToast } from './ToastProvider';

export function MemberPasswordView() {
  const router = useRouter();
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const parsed = editMemberPassword.safeParse(newPassword);
    if (!parsed.success) return toast(parsed.error.issues[0]?.message ?? 'Password baru tidak valid.', 'error');
    if (newPassword !== confirmPassword) return toast('Konfirmasi password baru belum cocok.', 'error');

    setBusy(true);
    try {
      const response = await fetch('/api/member-auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Password gagal diganti.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast('Password berhasil diganti. Sesi di perangkat lain telah dikeluarkan.');
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Terjadi kesalahan.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card security-card member-password-card" aria-labelledby="member-password-title">
      <h3 id="member-password-title"><IconLock size={18} /> Keamanan akun</h3>
      <p>Ganti password kapan saja. Password lama tidak dapat dilihat oleh siapa pun.</p>
      <form onSubmit={save}>
        <div className="field">
          <label className="lbl" htmlFor="member-current-password">Password saat ini</label>
          <input id="member-current-password" className="inp" type="password" autoComplete="current-password" required maxLength={72} value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
        </div>
        <div className="field">
          <label className="lbl" htmlFor="member-new-password">Password baru</label>
          <input id="member-new-password" className="inp" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
          <span className="hint">Minimal 8 karakter.</span>
        </div>
        <div className="field">
          <label className="lbl" htmlFor="member-confirm-password">Ulangi password baru</label>
          <input id="member-confirm-password" className="inp" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
        </div>
        <button type="submit" className="btn primary" disabled={busy || !currentPassword || !newPassword || !confirmPassword}>
          {busy ? 'Menyimpan…' : 'Ganti password'}
        </button>
      </form>
    </section>
  );
}
