export type ThemeId = 'light' | 'dark';

const THEME_STORAGE_KEY = 'fluentra-theme';

export function getStoredTheme(): ThemeId {
  if (typeof window === 'undefined') return 'dark';
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light') {
      return 'light';
    }
    if (val === 'dark' || val === 'midnight') {
      return 'dark';
    }
  } catch {}
  return 'dark';
}

export function applyTheme(theme: ThemeId): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.classList.toggle('dark', theme === 'dark');
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {}
  window.dispatchEvent(new CustomEvent('fluentra-theme-change', { detail: theme }));
}

export function initTheme(): ThemeId {
  const t = getStoredTheme();
  applyTheme(t);
  return t;
}
