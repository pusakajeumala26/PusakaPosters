'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SESSION_WARNING_MS } from '@/lib/session-limits';
import { useDialog } from '@/lib/use-dialog';

export type SessionKind = 'member' | 'admin' | 'super-admin';
export type SessionExpiry = { kind: SessionKind; expiresAt: number };

const SESSION_LABEL: Record<SessionKind, string> = {
  member: 'anggota',
  admin: 'admin',
  'super-admin': 'super-admin',
};

function formatCountdown(milliseconds: number) {
  const seconds = Math.ceil(Math.max(0, milliseconds) / 1000);
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`;
}

export function SessionExpiryModal({ sessions: initialSessions }: { sessions: SessionExpiry[] }) {
  const router = useRouter();
  const [sessions, setSessions] = useState(initialSessions);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const logoutStarted = useRef(false);
  const target = useMemo(() => sessions.reduce<SessionExpiry | null>((soonest, item) =>
    !soonest || item.expiresAt < soonest.expiresAt ? item : soonest, null), [sessions]);
  const remaining = target ? target.expiresAt - now : Number.POSITIVE_INFINITY;
  const open = !!target && now > 0 && remaining <= SESSION_WARNING_MS;
  const dialogRef = useDialog<HTMLDivElement>(() => {}, open);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function logout() {
    if (logoutStarted.current) return;
    logoutStarted.current = true;
    setBusy(true);
    try {
      await fetch('/api/session/logout', { method: 'POST' });
    } catch {
      // The server still rejects expired credentials if the browser is offline.
    } finally {
      router.replace('/');
      router.refresh();
    }
  }

  useEffect(() => {
    if (open && remaining <= 0 && !logoutStarted.current) void logout();
    // Countdown is intentionally checked once per second so an expired server session is promptly cleared.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, remaining]);

  async function stay() {
    if (!target || busy || remaining <= 0) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/session/renew', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session: target.kind }),
      });
      const result = await response.json().catch(() => ({})) as { expiresAt?: number; error?: string };
      if (!response.ok || !result.expiresAt) throw new Error(result.error ?? 'Sesi tidak dapat diperpanjang. Silakan masuk kembali.');
      setSessions((current) => current.map((item) => item.kind === target.kind ? { ...item, expiresAt: result.expiresAt! } : item));
      setNow(Date.now());
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Koneksi bermasalah. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  if (!open || !target) return null;

  return <div className="ov session-expiry-overlay" data-state="open">
    <div className="scrim" aria-hidden="true" />
    <section ref={dialogRef} className="contact-dialog session-expiry-dialog" role="alertdialog" aria-modal="true" aria-labelledby="session-expiry-title" aria-describedby="session-expiry-copy" tabIndex={-1}>
      <div className="session-expiry-mark" aria-hidden="true">◷</div>
      <span className="access-eyebrow">PENGINGAT SESI</span>
      <h2 id="session-expiry-title">Sesi {SESSION_LABEL[target.kind]} hampir berakhir</h2>
      <p id="session-expiry-copy">Untuk menjaga keamanan akun, sesi ini akan berakhir dalam</p>
      <output className="session-expiry-countdown" aria-live="polite" aria-atomic="true">{formatCountdown(remaining)}</output>
      {error && <p className="session-expiry-error" role="alert">{error}</p>}
      <div className="session-expiry-actions">
        <button type="button" className="btn ghost" onClick={() => void logout()} disabled={busy}>Logout</button>
        <button type="button" className="btn primary" onClick={() => void stay()} disabled={busy || remaining <= 0} data-autofocus>
          {busy ? 'Memproses…' : 'Tetap di halaman'}
        </button>
      </div>
    </section>
  </div>;
}
