'use client';

import { useEffect, useState } from 'react';
import { ThemeToggler, type Resolved, type ThemeSelection } from '@animate-ui/react/primitives/effects/theme-toggler';

type ThemePreference = ThemeSelection;

const THEME_LABEL: Record<ThemePreference, string> = {
  system: 'Sistem',
  light: 'Terang',
  dark: 'Gelap',
};

const NEXT_THEME: Record<ThemePreference, ThemePreference> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};

function applyTheme(preference: ThemePreference) {
  const root = document.documentElement;
  root.dataset.themeMode = preference;
  root.dataset.theme = preference === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : preference;
  try {
    localStorage.setItem('pusaka-theme', preference);
  } catch {
    // Theme still works for this tab when storage is unavailable.
  }
  const dark = root.dataset.theme === 'dark';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#f5f7fc');
}

export function ThemeSwitcher({ onAfterChange }: { onAfterChange?: () => void }) {
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [resolved, setResolved] = useState<Resolved>('light');

  useEffect(() => {
    const syncPreference = () => {
      const current = document.documentElement.dataset.themeMode;
      const next: ThemePreference = current === 'light' || current === 'dark' ? current : 'system';
      setPreference(next);
      setResolved(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
    };
    syncPreference();

    const syncSystemTheme = () => {
      if (document.documentElement.dataset.themeMode !== 'system') return;
      const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      setResolved(dark ? 'dark' : 'light');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#f5f7fc');
    };
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', syncSystemTheme);
    const syncStoredPreference = (event: StorageEvent) => {
      if (event.key !== 'pusaka-theme') return;
      const next: ThemePreference = event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : 'system';
      setPreference(next);
      applyTheme(next);
      setResolved(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
    };
    window.addEventListener('storage', syncStoredPreference);
    return () => {
      media.removeEventListener('change', syncSystemTheme);
      window.removeEventListener('storage', syncStoredPreference);
    };
  }, []);

  function setTheme(next: ThemePreference) {
    setPreference(next);
    setResolved(next === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : next);
    applyTheme(next);
    onAfterChange?.();
  }

  return (
    <ThemeToggler
      theme={preference}
      resolvedTheme={resolved}
      setTheme={setTheme}
      onImmediateChange={applyTheme}
    >
      {({ effective, toggleTheme }) => (
        <button
          type="button"
          role="menuitem"
          className="btn ghost block theme-switcher side-menu-item"
          onClick={() => toggleTheme(NEXT_THEME[effective])}
          aria-label={`Tema saat ini ${THEME_LABEL[effective]}. Ganti tema.`}
          title="Ganti tema"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {effective === 'light' ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></> : effective === 'dark' ? <path d="M20.2 15.2A8.5 8.5 0 0 1 8.8 3.8 8.5 8.5 0 1 0 20.2 15.2Z"/> : <><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/></>}
          </svg>
          Tema: {THEME_LABEL[effective]}
          <span aria-hidden="true">Ganti</span>
        </button>
      )}
    </ThemeToggler>
  );
}
