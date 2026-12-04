'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { COUNTRY_OPTIONS } from '@/lib/constants';
import { toTitleCase } from '@/lib/format';
import { processPhoto, STAGE_LABEL, type PhotoResult, type Stage } from '@/lib/photo';
import { preloadSegmenter } from '@/lib/segment';
import { useDialog } from '@/lib/use-dialog';
import { GENDER_LABELS, type EditableMember, type Gender, type MemberView } from '@/lib/types';
import type { PresencePhase } from '@/lib/use-presence';
import { memberFields, newMemberFields, newMemberPassword } from '@/lib/validation';
import { IconAlert, IconClose, IconImage, IconLock } from './icons';
import { Select } from './Select';
import { ContactAdmin } from './ContactAdmin';

export type EditingState = { member: MemberView; data: EditableMember };

type Field = 'name' | 'phone' | 'gender' | 'quote' | 'university' | 'prodi' | 'pw' | 'photo';
type Errors = Partial<Record<Field, string>>;

type Props = {
  open: boolean;
  presence: PresencePhase;
  editing: EditingState | null;
  admin: boolean;
  uploadAllowed: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
};

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <div className="err" id={id}>
      <IconAlert size={16} />
      {message}
    </div>
  );
}

export function UploadModal({ open, presence, editing, admin, uploadAllowed, onClose, onDone }: Props) {
  const ref = useDialog<HTMLFormElement>(onClose, open);
  const isEdit = !!editing;
  const closed = !uploadAllowed && !isEdit;
  const photoLocked = !uploadAllowed && isEdit;

  const [f, setF] = useState({
    name: editing?.data.name ?? '',
    cc: editing?.data.countryCode ?? '+62',
    phone: editing?.data.phone ?? '',
    gender: (editing?.data.gender ?? '') as Gender | '',
    quote: editing?.data.quote ?? '',
    university: editing?.data.university ?? '',
    prodi: editing?.data.prodi ?? '',
    pw: '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [sending, setSending] = useState(false);

  const [photo, setPhoto] = useState<PhotoResult | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [photoError, setPhotoError] = useState('');
  const [canRetryPhoto, setCanRetryPhoto] = useState(false);
  const lastFile = useRef<File | null>(null);
  const token = useRef(0);
  const photoRef = useRef<PhotoResult | null>(null);

  useEffect(() => {
    photoRef.current = photo;
  }, [photo]);
  useEffect(
    () => () => {
      token.current++;
      if (photoRef.current) URL.revokeObjectURL(photoRef.current.previewUrl);
    },
    [],
  );

  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => {
    setF((prev) => ({ ...prev, [key]: value }));
    const errKey: Field | null = key === 'cc' ? 'phone' : (key as Field);
    setErrors((prev) => ({ ...prev, [errKey]: undefined }));
    setFormError('');
  };

  async function runPhoto(file: File) {
    const mine = ++token.current;
    lastFile.current = file;
    setCanRetryPhoto(true);
    setPhotoError('');
    setErrors((p) => ({ ...p, photo: undefined }));
    setPhoto((old) => {
      if (old) URL.revokeObjectURL(old.previewUrl);
      return null;
    });
    setStage('baca');
    try {
      const result = await processPhoto(file, (s) => {
        if (token.current === mine) setStage(s);
      });
      if (token.current !== mine) {
        URL.revokeObjectURL(result.previewUrl);
        return;
      }
      setPhoto(result);
    } catch (e) {
      if (token.current === mine) setPhotoError(e instanceof Error ? e.message : 'Foto gagal diproses.');
    } finally {
      if (token.current === mine) setStage(null);
    }
  }

  function onPickPhoto(e: ChangeEvent<HTMLInputElement>) {
    if (photoLocked) return;
    const file = e.target.files?.[0];
    e.target.value = ''; // izinkan memilih file yang sama lagi
    if (file) void runPhoto(file);
  }

  function validate(): Errors {
    const errs: Errors = {};
    const fields = {
      name: f.name,
      countryCode: f.cc,
      phone: f.phone,
      gender: f.gender,
      quote: f.quote,
      university: f.university,
      prodi: f.prodi,
    };
    const parsed = (isEdit ? memberFields : newMemberFields).safeParse(fields);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as Field | undefined;
        if (key && !errs[key]) errs[key] = issue.message;
      }
    }
    if (!isEdit) {
      const p = newMemberPassword.safeParse(f.pw);
      if (!p.success) errs.pw = p.error.issues[0]?.message;
    }
    if (stage) errs.photo = 'Tunggu sampai foto selesai diproses.';
    else if (!isEdit && !photo) errs.photo = 'Pilih foto dulu.';
    return errs;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    const errs = validate();
    if (Object.values(errs).some(Boolean)) {
      setErrors(errs);
      const first = (['name', 'phone', 'gender', 'university', 'prodi', 'pw', 'photo'] as Field[]).find((k) => errs[k]);
      if (first) ref.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
      return;
    }

    const fd = new FormData();
    fd.set('name', f.name.trim());
    fd.set('countryCode', f.cc);
    fd.set('phone', f.phone);
    fd.set('gender', f.gender);
    fd.set('quote', f.quote);
    fd.set('university', f.university);
    fd.set('prodi', f.prodi);
    if (f.pw) fd.set('password', f.pw);
    if (photo && !photoLocked) {
      fd.set('original', photo.original, 'original.webp');
      if (photo.cutout) fd.set('cutout', photo.cutout, 'cutout.png');
    }

    setSending(true);
    setFormError('');
    try {
      const res = await fetch(editing ? `/api/members/${editing.member.id}` : '/api/members', {
        method: editing ? 'PATCH' : 'POST',
        body: fd,
      });
      const data = await res.json().catch(() => ({}) as { error?: string });
      if (!res.ok) {
        const message = (data as { error?: string }).error ?? 'Data gagal dikirim. Coba lagi.';
        setFormError(message);
        if (res.status === 409) setErrors({ phone: message });
        return;
      }
      onDone(isEdit ? 'Data berhasil diperbarui' : 'Data berhasil diupload');
    } catch {
      setFormError('Tidak bisa terhubung ke server. Periksa koneksi internetmu lalu coba lagi.');
    } finally {
      setSending(false);
    }
  }

  const processing = stage !== null;
  const existingPhoto = !photo && editing?.member.photoUrl ? editing.member.photoUrl : null;
  const thumbSrc = photo?.previewUrl ?? existingPhoto;
  const thumbChecker = photo ? !!photo.cutout : !!editing?.member.hasCutout;

  const fc = (k: Field) => (errors[k] ? 'field has-err' : 'field');
  const inv = (k: Field) => (errors[k] ? true : undefined);
  const desc = (k: Field) => (errors[k] ? `err-${k}` : undefined);

  return (
    <div className="ov" data-state={presence} aria-hidden={!open} inert={!open}>
      <button type="button" className="scrim" aria-label="Tutup form" tabIndex={-1} onClick={onClose} />
      <form ref={ref} className={isEdit && !admin ? 'dlg edit-dlg' : 'dlg'} role="dialog" aria-modal="true" aria-labelledby="up-title" tabIndex={-1} onSubmit={submit} noValidate>
        <div className="grab" aria-hidden="true" />
        <div className="dlg-h">
          <div>
            <h2 id="up-title">{isEdit ? 'Edit data diri' : 'Upload data diri'}</h2>
            <p>
              {isEdit
                ? 'Ubah yang perlu saja. Kosongkan password jika tidak diganti.'
                : 'Data ini dipakai untuk poster leting di media sosial.'}
            </p>
          </div>
          <button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}>
            <IconClose />
          </button>
        </div>

        {closed ? (
          <>
            <div className="notice">
              <IconLock size={22} />
              <div>
                <b>Upload sedang ditutup</b>
                <p>Panitia sudah menutup pengiriman data. Hubungi pengurus kalau kamu belum sempat upload.</p>
              </div>
            </div>
            <ContactAdmin compact />
            <div className="dlg-f">
              <button type="button" className="btn primary" onClick={onClose} data-autofocus>
                Mengerti
              </button>
            </div>
          </>
        ) : (
          <>
            {photoLocked && <div className="notice" role="status"><IconLock size={20} /><div><b>Tenggat penggantian foto telah tercapai</b><p>Foto profil dikunci. Anda tetap dapat memperbarui data profil tanpa memilih foto baru.</p></div></div>}
            {formError && (
              <div className="alert" role="alert">
                <IconAlert size={18} />
                <span>{formError}</span>
              </div>
            )}

            <div className="form">
              <div className={fc('name')}>
                <label className="lbl" htmlFor="f-name">
                  Nama lengkap
                </label>
                <input
                  id="f-name"
                  data-field="name"
                  data-autofocus
                  className="inp"
                  autoComplete="name"
                  placeholder="Sesuai yang ingin ditulis di poster"
                  value={f.name}
                  onChange={(e) => set('name', e.target.value)}
                  onBlur={() => set('name', toTitleCase(f.name))}
                  aria-invalid={inv('name')}
                  aria-describedby={desc('name')}
                />
                <FieldError id="err-name" message={errors.name} />
              </div>

              <div className={fc('phone')}>
                <label className="lbl" htmlFor="f-phone">
                  No. HP/WA
                </label>
                <div className="row">
                  <div className="rel cc">
                    <label className="sr" htmlFor="f-cc">
                      Kode negara
                    </label>
                    <Select id="f-cc" value={f.cc} onChange={(v) => set('cc', v)} searchable searchLabel="Cari kode negara"
                      options={COUNTRY_OPTIONS.map((c) => ({ value: c.code, label: c.label, searchText: c.code }))} />
                  </div>
                  <input
                    id="f-phone"
                    data-field="phone"
                    className="inp grow num"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder="812 3456 7890"
                    value={f.phone}
                    onChange={(e) => set('phone', e.target.value)}
                    aria-invalid={inv('phone')}
                    aria-describedby={desc('phone')}
                  />
                </div>
                <FieldError id="err-phone" message={errors.phone} />
              </div>

              <div className="field">
                <label className="lbl" htmlFor="f-quote">Quote (opsional)</label>
                <textarea id="f-quote" className="inp" maxLength={120} value={f.quote} onChange={(e) => set('quote', e.target.value)} placeholder="Satu langkah lagi, jadi bagian dari leting Pusaka Jeumala." />
                <span className="hint">{f.quote.length}/120</span>
              </div>

              <div className={fc('gender')}>
                <label className="lbl" htmlFor="f-gender">
                  Gender
                </label>
                <div className="rel">
                  <Select
                    id="f-gender"
                    value={f.gender}
                    onChange={(v) => set('gender', v as Gender | '')}
                    dataField="gender" invalid={!!errors.gender} describedBy={desc('gender')}
                    options={[{ value: '', label: 'Pilih gender' }, { value: 'L', label: GENDER_LABELS.L }, { value: 'P', label: GENDER_LABELS.P }]} />
                </div>
                <FieldError id="err-gender" message={errors.gender} />
              </div>

              <div className={fc('university')}>
                <label className="lbl" htmlFor="f-university">Universitas {!isEdit && <i>*</i>}</label>
                <input id="f-university" data-field="university" className="inp" autoComplete="organization" maxLength={120} placeholder="Nama universitas" value={f.university} onChange={(e) => set('university', e.target.value)} aria-invalid={inv('university')} aria-describedby={desc('university')} />
                <FieldError id="err-university" message={errors.university} />
              </div>

              <div className={fc('prodi')}>
                <label className="lbl" htmlFor="f-prodi">Prodi {!isEdit && <i>*</i>}</label>
                <input id="f-prodi" data-field="prodi" className="inp" maxLength={120} placeholder="Program studi" value={f.prodi} onChange={(e) => set('prodi', e.target.value)} aria-invalid={inv('prodi')} aria-describedby={desc('prodi')} />
                <FieldError id="err-prodi" message={errors.prodi} />
              </div>

              {!isEdit && <div className={fc('pw')}>
                <label className="lbl" htmlFor="f-pw">
                  {isEdit ? 'Password baru (opsional)' : 'Password'}
                </label>
                <div className="pw">
                  <input
                    id="f-pw"
                    data-field="pw"
                    className="inp"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Minimal 8 karakter"
                    value={f.pw}
                    onChange={(e) => set('pw', e.target.value)}
                    aria-invalid={inv('pw')}
                    aria-describedby={desc('pw') ?? 'pw-hint'}
                  />
                  <button type="button" onClick={() => setShowPw((v) => !v)} aria-pressed={showPw}>
                    {showPw ? 'Sembunyikan' : 'Tampilkan'}
                  </button>
                </div>
                <div className="hint" id="pw-hint">
                  <span>Dipakai untuk masuk ke akun anggota.</span>
                </div>
                <FieldError id="err-pw" message={errors.pw} />
              </div>}

              <div className={fc('photo')}>
                <span className="lbl" id="f-photo-l">
                  Foto
                </span>
                <label className={photoLocked ? 'drop is-locked' : 'drop'} onClick={() => { if (!photoLocked) preloadSegmenter(); }}>
                  <input
                    data-field="photo"
                    className="sr"
                    type="file"
                    disabled={photoLocked}
                    accept="image/jpeg,image/png,image/webp"
                    aria-labelledby="f-photo-l"
                    aria-describedby={errors.photo ? 'err-photo' : 'photo-sub'}
                    onChange={onPickPhoto}
                  />
                  <span className={thumbChecker && thumbSrc ? 'thumb checker' : 'thumb'} aria-hidden="true">
                    {processing ? (
                      <span className="spin" />
                    ) : thumbSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element -- blob URL lokal
                      <img src={thumbSrc} alt="" />
                    ) : (
                      <IconImage size={26} />
                    )}
                  </span>
                  <span style={{ minWidth: 0 }}>
                    <b>
                      {processing
                        ? 'Memproses foto…'
                        : photoLocked
                          ? 'Penggantian foto dikunci'
                          : photo
                          ? 'Foto siap dikirim'
                          : existingPhoto
                            ? 'Foto saat ini'
                            : 'Pilih foto'}
                    </b>
                    <span className="drop-sub" id="photo-sub">
                      {processing && stage
                        ? STAGE_LABEL[stage]
                        : photoLocked
                          ? 'Tenggat upload foto telah tercapai.'
                          : photo
                          ? photo.cutout
                            ? 'Latar belakang sudah dihapus. Ketuk untuk mengganti.'
                            : 'Ketuk untuk mengganti foto.'
                          : existingPhoto
                            ? 'Ketuk untuk mengganti foto.'
                            : 'JPG, PNG, atau WebP. Wajah jelas, satu orang saja.'}
                    </span>
                  </span>
                </label>
                <FieldError id="err-photo" message={errors.photo} />
                {photoError && (
                  <div className="alert" role="alert">
                    <IconAlert size={18} />
                    <span>{photoError}</span>
                  </div>
                )}
                {photo?.cutoutError && (
                  <div className="alert" role="status">
                    <IconAlert size={18} />
                    <div>
                      <span>{photo.cutoutError}</span>
                      {canRetryPhoto && (
                        <div style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            className="btn ghost"
                            style={{ height: 44 }}
                            onClick={() => lastFile.current && void runPhoto(lastFile.current)}
                          >
                            Coba hapus latar lagi
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="dlg-f">
              <button type="button" className="btn ghost" onClick={onClose}>
                Batal
              </button>
              <button type="submit" className="btn primary" disabled={sending || processing}>
                {sending ? 'Mengirim…' : isEdit ? 'Simpan perubahan' : 'Upload data'}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
