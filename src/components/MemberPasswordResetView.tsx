'use client';

import { useEffect, useMemo, useState } from 'react';
import { useToast } from './ToastProvider';

type ResetMember = { id: string; name: string; countryCode: string; phone: string };

export function MemberPasswordResetView() {
  const toast = useToast();
  const [members, setMembers] = useState<ResetMember[]>([]);
  const [query, setQuery] = useState('');
  const [memberId, setMemberId] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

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

  async function resetPassword() {
    if (busy || !selected) return;
    if (!window.confirm(`Reset password ${selected.name}? Sesi aktif anggota ini akan langsung dikeluarkan.`)) return;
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
        <select id="reset-member-select" className="inp" value={memberId} disabled={loading || visibleMembers.length === 0} onChange={(event) => { setMemberId(event.target.value); setTemporaryPassword(''); }}>
          <option value="">{loading ? 'Memuat anggota…' : visibleMembers.length ? 'Pilih anggota' : 'Anggota tidak ditemukan'}</option>
          {visibleMembers.map((member) => <option key={member.id} value={member.id}>{member.name} · +{member.countryCode} {member.phone}</option>)}
        </select>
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
    </section>
  );
}
