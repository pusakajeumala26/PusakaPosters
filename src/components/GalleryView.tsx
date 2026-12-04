'use client';

import { useMemo, useState } from 'react';
import { formatWhen, initials } from '@/lib/format';
import { filterMembersByName } from '@/lib/gallery-search';
import { thumbSrc } from '@/lib/thumb';
import type { MemberView } from '@/lib/types';
import { downloadPhotosZip } from '@/lib/zip-client';
import { IconCheck, IconClose, IconDownload, IconSearch } from './icons';
import { useToast } from './ToastProvider';

export function GalleryView({ members }: { members: MemberView[] }) {
  const toast = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const filteredMembers = useMemo(() => filterMembersByName(members, query), [members, query]);

  const allVisibleSelected = filteredMembers.length > 0 && filteredMembers.every((member) => selected.has(member.id));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  async function download() {
    const chosen = members.filter((m) => selected.has(m.id));
    if (!chosen.length || busy) return;
    setBusy('Menyiapkan…');
    try {
      const n = await downloadPhotosZip(chosen, (done, total) => setBusy(`${done}/${total}`));
      toast(`${n} foto dan data anggota CSV masuk ZIP`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'ZIP gagal dibuat.', 'error');
    } finally {
      setBusy(null);
    }
  }

  if (members.length === 0) {
    return (
      <div className="empty">
        <b>Belum ada foto</b>
        <p>Foto akan muncul di sini setelah anggota upload.</p>
      </div>
    );
  }

  return (
    <>
      <div className="bar-h">
        <div>
          <h2>Semua foto</h2>
          <p className="num" aria-live="polite">
            {selected.size ? `${selected.size} foto dipilih` : query.trim() ? `${filteredMembers.length} dari ${members.length} anggota` : `${members.length} foto, ketuk untuk memilih`}
          </p>
        </div>
        <div className="acts">
          <button
            type="button"
            className="btn ghost"
            onClick={() => setSelected((previous) => {
              const next = new Set(previous);
              if (allVisibleSelected) filteredMembers.forEach((member) => next.delete(member.id));
              else filteredMembers.forEach((member) => next.add(member.id));
              return next;
            })}
          >
            {allVisibleSelected ? 'Batal pilih hasil' : query.trim() ? 'Pilih hasil' : 'Pilih semua'}
          </button>
          <button type="button" className="btn primary" onClick={download} disabled={selected.size === 0 || !!busy}>
            <IconDownload size={18} />
            {busy ? `ZIP ${busy}` : 'Unduh ZIP'}
          </button>
        </div>
      </div>

      <div className="gallery-search-row">
        <div className="gallery-search">
          <IconSearch size={20} />
          <input
            id="gallery-member-search"
            type="search"
            aria-label="Cari nama anggota"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari nama anggota…"
            autoComplete="off"
            aria-describedby="gallery-search-hint"
          />
          {query && <button type="button" className="gallery-search-clear" aria-label="Hapus pencarian" onClick={() => setQuery('')}><IconClose size={18} /></button>}
        </div>
        <span id="gallery-search-hint" className="gallery-search-hint" aria-live="polite">
          {query.trim() ? `${filteredMembers.length} hasil` : 'Cari berdasarkan nama'}
        </span>
      </div>

      {filteredMembers.length === 0 ? (
        <div className="empty gallery-empty" role="status">
          <b>Nama anggota tidak ditemukan</b>
          <p>Coba periksa ejaan atau gunakan nama yang lebih singkat.</p>
          <button type="button" className="btn ghost" onClick={() => setQuery('')}>Hapus pencarian</button>
        </div>
      ) : (
      <div className="gal">
        {filteredMembers.map((m) => {
          const on = selected.has(m.id);
          return (
            <button key={m.id} type="button" className={on ? 'tile on' : 'tile'} aria-pressed={on} onClick={() => toggle(m.id)}>
              <span className={m.hasCutout ? 'ph checker' : 'ph'} aria-hidden="true">
                {m.thumbUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- thumbnail dari route kita sendiri
                  <img className="image-pending" src={thumbSrc(m.thumbUrl, 480) ?? undefined} alt="" loading="lazy" decoding="async" onLoad={(e) => e.currentTarget.classList.replace('image-pending', 'image-loaded')} />
                ) : (
                  initials(m.name)
                )}
              </span>
              <span className="tick" aria-hidden="true">
                <IconCheck size={14} />
              </span>
              <b>{m.name}</b>
              <span className="sub" suppressHydrationWarning>
                {m.hasCutout ? 'Tanpa latar' : 'Foto asli saja'} · {formatWhen(m.createdAt)}
              </span>
            </button>
          );
        })}
      </div>
      )}
    </>
  );
}
