import React from 'react';

interface FluentraLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  theme?: 'dark' | 'light';
  compactSubtitleOnMobile?: boolean;
}

export const FluentraLogo: React.FC<FluentraLogoProps> = ({
  size = 'md',
  showWordmark = true,
  theme = 'light',
  compactSubtitleOnMobile = false,
}) => {
  const iconSizes = {
    sm: 'w-7 h-7 text-xs',
    md: 'w-8 h-8 sm:w-9 sm:h-9 text-sm',
    lg: 'w-11 h-11 sm:w-12 sm:h-12 text-lg',
  };

  const textSizes = {
    sm: 'text-base sm:text-lg',
    md: 'text-lg sm:text-xl',
    lg: 'text-xl sm:text-2xl',
  };

  const isDark = theme === 'dark';

  return (
    <div className="flex items-center gap-2.5 sm:gap-3 select-none">
      <div
        className={`${iconSizes[size]} rounded-xl flex items-center justify-center font-display font-bold shadow-sm transition-transform hover:scale-105 shrink-0 ${
          isDark
            ? 'bg-gradient-to-br from-[#2563EB] to-[#14B8A6] text-white shadow-blue-900/30'
            : 'bg-gradient-to-br from-[#101D35] to-[#2563EB] text-white shadow-slate-900/10'
        }`}
      >
        <span className="tracking-tighter">F</span>
      </div>
      {showWordmark && (
        <div className="flex flex-col min-w-0">
          <span
            className={`font-display font-bold tracking-tight leading-none ${
              textSizes[size]
            } ${isDark ? 'text-white' : 'text-[#101D35]'}`}
          >
            Fluentra
          </span>
          <span
            className={`${
              compactSubtitleOnMobile ? 'hidden sm:block' : ''
            } text-[10px] tracking-widest font-mono uppercase font-semibold mt-0.5 ${
              isDark ? 'text-[#14B8A6]' : 'text-[#2563EB]'
            }`}
          >
            Fluency Platform
          </span>
        </div>
      )}
    </div>
  );
};
