'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { COUNTRY_OPTIONS } from '@/lib/constants';
import { processPhoto, STAGE_LABEL, type PhotoResult, type Stage } from '@/lib/photo';
import { newMemberFields, newMemberPassword } from '@/lib/validation';
import { IconAlert, IconChevronLeft, IconImage, IconLock } from './icons';
import { Select } from './Select';
import { useToast } from './ToastProvider';
import { ContactAdmin } from './ContactAdmin';
import { usePhotoUploadAllowed } from '@/lib/use-photo-upload-window';

type Mode = 'login' | 'register' | 'help';

function Brand({ compact = false }: { compact?: boolean }) {
  return <div className={compact ? 'member-brand compact' : 'member-brand'}>
    <Image src="/brand/pusaka-jeumala.webp" alt="" width={42} height={42} priority />
    <span><b>PusakaPosters</b><small>Leting Pusaka Jeumala</small></span>
  </div>;
}

export function MemberAccessView({ uploadOpen = true, deadline = '', deadlineTime = '23:59' }: { uploadOpen?: boolean; deadline?: string; deadlineTime?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('register');
  const [countryCode, setCountryCode] = useState('+62');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [gender, setGender] = useState('');
  const [quote, setQuote] = useState('');
  const [university, setUniversity] = useState('');
  const [prodi, setProdi] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [photo, setPhoto] = useState<PhotoResult | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const registrationOpen = usePhotoUploadAllowed(uploadOpen, deadline, deadlineTime);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.previewUrl); }, [photo]);

  async function choosePhoto(file?: File) {
    if (!file) return;
    if (photo) URL.revokeObjectURL(photo.previewUrl);
    setPhoto(null);
    setError('');
    try {
      const result = await processPhoto(file, setStage);
      setPhoto(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Foto tidak dapat diproses.');
    } finally {
      setStage(null);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      let response: Response;
      if (mode === 'login') {
        response = await fetch('/api/member-auth/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ countryCode, phone, password }),
        });
      } else {
        const valid = newMemberFields.safeParse({ name, countryCode, phone, gender, quote, university, prodi });
        if (!valid.success) throw new Error(valid.error.issues[0]?.message ?? 'Periksa kembali data anggota.');
        const validPassword = newMemberPassword.safeParse(password);
        if (!validPassword.success) throw new Error(validPassword.error.issues[0]?.message ?? 'Password tidak valid.');
        if (!photo) throw new Error('Pilih foto profil untuk membuat akun.');
        const body = new FormData();
        body.set('name', valid.data.name);
        body.set('countryCode', valid.data.countryCode);
        body.set('phone', valid.data.phone);
        body.set('gender', valid.data.gender);
        body.set('quote', valid.data.quote ?? '');
        body.set('university', valid.data.university);
        body.set('prodi', valid.data.prodi);
        body.set('password', validPassword.data);
        body.set('original', photo.original, 'original.webp');
        if (photo.cutout) body.set('cutout', photo.cutout, 'cutout.png');
        response = await fetch('/api/member-auth/register', { method: 'POST', body });
      }
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Tidak dapat memproses akun. Coba lagi.');
      toast(mode === 'register' ? 'Akun berhasil dibuat' : 'Selamat datang kembali');
      router.replace('/');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Tidak dapat terhubung ke server.');
    } finally {
      setBusy(false);
    }
  }

  const header = <header className="member-access-header">
    {mode === 'help' && <button type="button" className="member-back" onClick={() => { setMode('login'); setError(''); }} aria-label="Kembali ke login"><IconChevronLeft size={20} /></button>}
    <Brand />
  </header>;

  return <section className="member-access" aria-labelledby="access-title">
    {header}
    {mode === 'help' ? (
      <div className="access-panel help-panel">
        <div className="help-symbol" aria-hidden="true">☏</div>
        <h1 id="access-title">Butuh bantuan login?</h1>
        <p className="access-lead">Lupa password atau mengalami kendala saat masuk?</p>
        <div className="help-note"><IconLock size={18} /><div><b>Reset password dilakukan melalui panitia/admin.</b><p>Demi keamanan data, kami tidak dapat mereset password secara otomatis di aplikasi. Silakan hubungi pengurus Pusaka Jeumala untuk dibantu.</p></div></div>
        <ContactAdmin compact />
        <p className="help-fallback">Jika WhatsApp tidak terbuka, pastikan aplikasinya terpasang atau hubungi pengurus melalui grup resmi.</p>
        <button type="button" className="btn ghost block" onClick={() => { setMode('login'); setError(''); }}><IconChevronLeft size={18} /> Kembali ke login</button>
      </div>
    ) : (
      <div className={mode === 'register' ? 'access-panel register-panel' : 'access-panel login-panel'}>
        {mode === 'login' ? <>
          <div className="access-heading">
            <span className="access-eyebrow">RUANG ANGGOTA</span>
            <h1 id="access-title">Masuk ke akun anggota</h1>
            <p>Masukkan nomor HP dan password yang Anda gunakan saat mendaftar untuk mengelola profil dan foto.</p>
          </div>
          <form className="access-form" onSubmit={submit} noValidate>
            <div className="field">
              <label className="lbl" htmlFor="member-phone">Nomor telepon</label>
              <div className="row">
                <div className="rel cc"><Select id="member-country" value={countryCode} onChange={setCountryCode} required searchable searchLabel="Cari kode negara" options={COUNTRY_OPTIONS.map((item) => ({ value: item.code, label: item.label, searchText: item.code }))} /></div>
                <input id="member-phone" className="inp grow num" type="tel" inputMode="tel" autoComplete="tel-national" required placeholder="81234567890" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <span className="access-hint">Pilih kode negara, lalu masukkan nomor yang terdaftar tanpa kode negara. Contoh: 81234567890.</span>
            </div>
            <div className="field">
              <label className="lbl" htmlFor="member-password">Password</label>
              <div className="password-wrap"><input id="member-password" className="inp" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} aria-pressed={showPassword}><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{showPassword ? <><path d="M3 3l18 18"/><path d="M10.58 10.59a2 2 0 0 0 2.83 2.83"/><path d="M9.88 5.09A10.7 10.7 0 0 1 12 4.9c5.5 0 9 7.1 9 7.1a15.8 15.8 0 0 1-2.28 3.1M6.6 6.6C4.25 8.05 3 12 3 12s3.5 7.1 9 7.1a9.8 9.8 0 0 0 4-.84"/></> : <><path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"/><circle cx="12" cy="12" r="3"/></>}</svg></button></div>
            </div>
            {error && <div className="access-error" role="alert"><IconAlert size={17} />{error}</div>}
            <button className="btn primary block access-submit" type="submit" disabled={busy}>{busy ? 'Memproses…' : 'Masuk ke profil'}</button>
          </form>
          <button type="button" className="invite-link" onClick={() => { setMode('register'); setError(''); }}>Belum punya akun? Daftar sekarang <span>›</span></button>
          <div className="access-help-card"><div className="help-card-icon">◉</div><div><b>Butuh bantuan?</b><p>Lupa password atau mengalami kendala saat masuk?</p><button type="button" onClick={() => { setMode('help'); setError(''); }}>Hubungi pengurus</button></div></div>
          <p className="access-admin-link">Panitia? <Link href="/status">Masuk sebagai admin <span>›</span></Link></p>
        </> : !registrationOpen ? <>
          <div className="access-heading">
            <span className="access-eyebrow">PENDAFTARAN ANGGOTA</span>
            <h1 id="access-title">Pendaftaran ditutup</h1>
            <p>Tenggat upload telah tercapai atau pendaftaran sedang ditutup oleh panitia.</p>
          </div>
          <div className="signup-guidance" role="status">
            <b><IconLock size={17} /> Pendaftaran dan upload foto terkunci</b>
            <p>Jika Anda sudah memiliki akun, silakan masuk seperti biasa. Untuk meminta perpanjangan tenggat, hubungi pengurus Pusaka Jeumala.</p>
          </div>
          <button type="button" className="btn primary block access-submit" onClick={() => { setMode('login'); setError(''); }}>Masuk ke akun anggota</button>
          <ContactAdmin compact />
        </> : <>
          <div className="access-heading">
            <span className="access-eyebrow">PENDAFTARAN ANGGOTA</span>
            <h1 id="access-title">Daftar akun anggota</h1>
            <p>Buat akun untuk menyimpan data anggota, mengelola profil, dan memperbarui foto Anda.</p>
          </div>
          <button type="button" className="invite-link signup-login-link" onClick={() => { setMode('login'); setError(''); }}>Sudah punya akun? Masuk <span>›</span></button>
          <div className="signup-guidance" aria-label="Informasi pendaftaran">
            <b>Bagaimana cara mendaftar?</b>
            <p>Isi identitas sesuai data untuk poster, buat password minimal 8 karakter, lalu unggah foto profil. Nomor HP dan password ini digunakan untuk masuk kembali.</p>
            <p className="signup-privacy">Foto diproses sebelum diunggah. Profil hanya dapat dilihat oleh Anda dan panitia/admin.</p>
          </div>
          <form className="access-form register-form" onSubmit={submit} noValidate>
            <div className="field">
              <label className="lbl" htmlFor="member-name">Nama lengkap <i>*</i></label>
              <input id="member-name" className="inp" autoComplete="name" required maxLength={80} placeholder="Nama sesuai untuk poster" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label className="lbl" htmlFor="member-phone-register">Nomor telepon WhatsApp <i>*</i></label>
              <div className="row">
                <div className="rel cc"><Select id="member-country" value={countryCode} onChange={setCountryCode} required searchable searchLabel="Cari kode negara" options={COUNTRY_OPTIONS.map((item) => ({ value: item.code, label: item.label, searchText: item.code }))} /></div>
                <input id="member-phone-register" className="inp grow num" type="tel" inputMode="tel" autoComplete="tel-national" required placeholder="81234567890" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <span className="access-hint">Pilih kode negara, lalu masukkan nomor tanpa kode negara. Kami menggunakannya untuk login dan membantu pengurus menghubungi Anda.</span>
            </div>
            <fieldset className="gender-field"><legend className="lbl">Jenis kelamin <i>*</i></legend><div className="gender-options">
              <label className={gender === 'L' ? 'gender-option selected' : 'gender-option'}><input className="sr" type="radio" name="gender" value="L" required checked={gender === 'L'} onChange={() => setGender('L')} />{gender === 'L' ? '⦿' : '◯'} Laki-laki</label>
              <label className={gender === 'P' ? 'gender-option selected' : 'gender-option'}><input className="sr" type="radio" name="gender" value="P" required checked={gender === 'P'} onChange={() => setGender('P')} />{gender === 'P' ? '⦿' : '◯'} Perempuan</label>
            </div></fieldset>
            <div className="field">
              <label className="lbl" htmlFor="member-university">Universitas <i>*</i></label>
              <input id="member-university" className="inp" autoComplete="organization" maxLength={120} placeholder="Nama universitas" value={university} onChange={(e) => setUniversity(e.target.value)} required />
            </div>
            <div className="field">
              <label className="lbl" htmlFor="member-prodi">Prodi <i>*</i></label>
              <input id="member-prodi" className="inp" maxLength={120} placeholder="Program studi" value={prodi} onChange={(e) => setProdi(e.target.value)} required />
            </div>
            <div className="field">
              <label className="lbl" htmlFor="member-quote">Quote (opsional)</label>
              <textarea id="member-quote" className="inp quote-input" maxLength={120} placeholder="Satu langkah lagi, jadi bagian dari leting Pusaka Jeumala." value={quote} onChange={(e) => setQuote(e.target.value)} />
              <span className="field-counter">{quote.length}/120</span>
            </div>
            <div className="field">
              <label className="lbl" htmlFor="member-password">Password <i>*</i></label>
              <div className="password-wrap"><input id="member-password" className="inp" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} aria-pressed={showPassword}><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{showPassword ? <><path d="M3 3l18 18"/><path d="M10.58 10.59a2 2 0 0 0 2.83 2.83"/><path d="M9.88 5.09A10.7 10.7 0 0 1 12 4.9c5.5 0 9 7.1 9 7.1s-.75 1.5-2.1 3.1M6.6 6.6C4.25 8.05 3 12 3 12s3.5 7.1 9 7.1a9.8 9.8 0 0 0 4-.84"/></> : <><path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"/><circle cx="12" cy="12" r="3"/></>}</svg></button></div>
              <span className="access-hint">Minimal 8 karakter. Simpan password ini untuk login berikutnya.</span>
            </div>
            <div className="field">
              <span className="lbl">Foto profil <i>*</i></span>
              <input ref={inputRef} className="sr" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Foto profil" aria-required="true" required onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; void choosePhoto(file); }} />
              <button type="button" className={photo ? 'access-photo has-photo' : 'access-photo'} onClick={() => inputRef.current?.click()} disabled={stage !== null}>
                <span className="access-photo-preview">{photo ? <img src={photo.previewUrl} alt="Pratinjau foto profil" /> : stage ? <span className="spin" /> : <IconImage size={22} />}</span>
                <span><b>{stage ? STAGE_LABEL[stage] : photo ? 'Foto siap digunakan' : 'Pilih foto profil'}</b><small>{photo?.cutoutError ?? 'Pilih foto diri yang benar dan Anda berhak gunakan · JPG, PNG, atau WebP · maks. 5 MB'}</small></span>
                <span className="access-photo-arrow">{photo ? 'Ganti' : 'Pilih'}</span>
              </button>
              {stage && <div className="photo-progress" aria-live="polite"><span className="progress-track"><i /></span><small>{STAGE_LABEL[stage]}</small></div>}
            </div>
            {error && <div className="access-error" role="alert"><IconAlert size={17} />{error}</div>}
            <div className="help-note compact-note"><IconLock size={16} /><p>Foto diproses sebelum diunggah. Profil hanya dapat dilihat oleh Anda dan panitia/admin.</p></div>
            <button className="btn primary block access-submit" type="submit" disabled={busy || stage !== null}>{busy ? 'Memproses…' : 'Buat akun & upload foto'}</button>
          </form>
        </>}
      </div>
    )}
    <footer className="access-footer">PUSAKA JEUMALA <span>·</span> DATA ANGGOTA TERLINDUNGI</footer>
  </section>;
}
