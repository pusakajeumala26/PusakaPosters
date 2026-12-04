'use client';

import { useEffect, useMemo, useState } from 'react';
import { useDialog } from '@/lib/use-dialog';
import { usePresence } from '@/lib/use-presence';
import { IconAlert, IconClose } from './icons';
import { useToast } from './ToastProvider';
import { Select } from './Select';

type ResetMember = { id: string; name: string; countryCode: string; phone: string };

export function MemberPasswordResetView() {
  const toast = useToast();
  const [members, setMembers] = useState<ResetMember[]>([]);
  const [query, setQuery] = useState('');
  const [memberId, setMemberId] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const confirmPresence = usePresence(confirming, 340);
  const confirmRef = useDialog<HTMLElement>(() => setConfirming(false), confirming && confirmPresence.present);

  useEffect(() => {
    let active = true;
    void fetch('/api/admin/members/password', { cache: 'no-store' })
      .then(async (response) => {
        const data = (await response.json().catch(() => ({}))) as { members?: ResetMember[]; error?: string };
        if (!response.ok) throw new Error(data.error ?? 'Daftar anggota gagal dimuat.');
        if (active) setMembers(data.members ?? []);
      })
      .catch((error: unknown) => { if (active) toast(error instanceof Error ? error.message : 'Daftar anggota gagal dimuat.', 'error'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [toast]);

  const visibleMembers = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return members.filter((member) => `${member.name} ${member.countryCode} ${member.phone}`.toLocaleLowerCase().includes(normalized));
  }, [members, query]);
  const selected = members.find((member) => member.id === memberId);

  function resetPassword() {
    if (busy || !selected) return;
    setConfirming(true);
  }

  async function confirmResetPassword() {
    if (busy || !selected) return;
    setConfirming(false);
    setBusy(true);
    setTemporaryPassword('');
    try {
      const response = await fetch('/api/admin/members/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: selected.id }),
      });
      const data = (await response.json().catch(() => ({}))) as { temporaryPassword?: string; error?: string };
      if (!response.ok || !data.temporaryPassword) throw new Error(data.error ?? 'Reset password gagal.');
      setTemporaryPassword(data.temporaryPassword);
      toast('Password sementara dibuat. Salin dan sampaikan secara privat.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Terjadi kesalahan.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      toast('Password sementara disalin');
    } catch {
      toast('Gagal menyalin. Pilih password sementara lalu salin secara manual.', 'error');
    }
  }

  return (
    <section className="card security-card member-reset-card" aria-labelledby="member-reset-title">
      <h3 id="member-reset-title">Reset password anggota</h3>
      <p>Cari anggota, lalu buat password sementara acak. Password hanya ditampilkan sekali dan sesi anggota akan dikeluarkan.</p>
      <div className="field">
        <label className="lbl" htmlFor="reset-member-search">Cari nama atau nomor telepon</label>
        <input id="reset-member-search" className="inp" type="search" autoComplete="off" value={query} onChange={(event) => { setQuery(event.target.value); setTemporaryPassword(''); }} placeholder="Nama atau nomor telepon" />
      </div>
      <div className="field">
        <label className="lbl" htmlFor="reset-member-select">Anggota</label>
        <Select
          id="reset-member-select"
          className="inp"
          value={memberId}
          required
          disabled={loading || visibleMembers.length === 0}
          onChange={(value) => { setMemberId(value); setTemporaryPassword(''); }}
          options={[
            { value: '', label: loading ? 'Memuat anggota…' : visibleMembers.length ? 'Pilih anggota' : 'Anggota tidak ditemukan' },
            ...visibleMembers.map((member) => ({ value: member.id, label: member.name + ' · +' + member.countryCode + ' ' + member.phone })),
          ]}
        />
      </div>
      <button type="button" className="btn primary" onClick={resetPassword} disabled={busy || !selected}>
        {busy ? 'Membuat password…' : 'Buat password sementara'}
      </button>
      {temporaryPassword && (
        <div className="member-temp-password" role="status">
          <b>Password sementara · tampil sekali</b>
          <div className="member-temp-password-row">
            <code>{temporaryPassword}</code>
            <button type="button" className="btn" onClick={copyPassword}>Salin</button>
          </div>
          <p>Kirim melalui kanal privat yang sudah diverifikasi. Minta anggota masuk lalu segera mengganti password dari bagian Keamanan akun di Profil.</p>
          <button type="button" className="btn" onClick={() => setTemporaryPassword('')}>Sembunyikan password</button>
        </div>
      )}
      {confirmPresence.present && selected && (
        <div className="ov member-reset-confirm-overlay" data-state={confirmPresence.phase} aria-hidden={!confirming} inert={!confirming}>
          <button type="button" className="scrim" aria-label="Batalkan reset password" tabIndex={-1} onClick={() => setConfirming(false)} />
          <section ref={confirmRef} className="dlg member-reset-confirm" role="alertdialog" aria-modal="true" aria-labelledby="member-reset-confirm-title" aria-describedby="member-reset-confirm-copy" tabIndex={-1}>
            <div className="member-reset-confirm-icon"><IconAlert size={22} /></div>
            <div className="dlg-h">
              <div>
                <h2 id="member-reset-confirm-title">Reset password anggota?</h2>
                <p id="member-reset-confirm-copy">Password sementara baru akan dibuat untuk <b>{selected.name}</b>. Semua sesi aktif anggota ini akan langsung berakhir.</p>
              </div>
              <button type="button" className="icon-btn" aria-label="Tutup dialog" onClick={() => setConfirming(false)}><IconClose size={18} /></button>
            </div>
            <div className="member-reset-confirm-note">Password sementara hanya ditampilkan sekali. Sampaikan kepada anggota melalui kanal privat.</div>
            <div className="dlg-f">
              <button type="button" className="btn ghost" onClick={() => setConfirming(false)} data-autofocus>Batal</button>
              <button type="button" className="btn member-reset-confirm-submit" onClick={() => void confirmResetPassword()}>Ya, reset password</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
