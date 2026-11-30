import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { applyTheme, getStoredTheme, ThemeId } from '../lib/theme';

interface ThemeSwitcherProps {
  className?: string;
  compactOnMobile?: boolean;
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  className = '',
  compactOnMobile = false,
}) => {
  const [theme, setTheme] = useState<ThemeId>('light');

  useEffect(() => {
    setTheme(getStoredTheme());
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent<ThemeId>;
      if (customEvent.detail === 'light' || customEvent.detail === 'dark') {
        setTheme(customEvent.detail);
      }
    };
    window.addEventListener('fluentra-theme-change', handler);
    return () => window.removeEventListener('fluentra-theme-change', handler);
  }, []);

  const toggleTheme = () => {
    const next: ThemeId = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setTheme(next);
  };

  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`inline-flex items-center justify-center gap-2 min-h-[40px] sm:min-h-[34px] ${
        compactOnMobile ? 'px-2.5 sm:px-3' : 'px-3'
      } py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors text-xs cursor-pointer touch-manipulation ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
      ) : (
        <Moon className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-700 shrink-0" />
      )}
      <span className={compactOnMobile ? 'hidden sm:inline' : ''}>
        {isDark ? 'Light' : 'Dark'}
      </span>
    </button>
  );
};
