import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';

export interface FluentraSplashIntroProps {
  onComplete?: () => void;
  mode?: 'intro' | 'loader';
  statusLabel?: string;
  readyToFinish?: boolean;
}

const FLUENTRA_F_PATH =
  'M156 128 H356 V188 H228 V240 H332 V296 H228 V384 H156 Z';

const VOICE_WAVE_BARS = [
  { base: 0.44, peak: 0.94, delay: 0 },
  { base: 0.64, peak: 1.0, delay: 0.14 },
  { base: 0.5, peak: 0.88, delay: 0.28 },
  { base: 0.72, peak: 0.98, delay: 0.42 },
  { base: 0.42, peak: 0.84, delay: 0.56 },
];

export function shouldSkipFluentraIntro(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

function removeBootSplash(): void {
  if (typeof document === 'undefined') return;
  const boot = document.getElementById('boot-splash');
  if (boot) {
    boot.remove();
  }
}

export const FluentraSplashIntro: React.FC<FluentraSplashIntroProps> = ({
  onComplete,
  mode = 'intro',
  statusLabel,
  readyToFinish = true,
}) => {
  const gradientId = useId();
  const [minDurationElapsed, setMinDurationElapsed] = useState(false);
  const [phase, setPhase] = useState<'entering' | 'fading' | 'done'>('entering');
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    removeBootSplash();
    setPhase('done');
    onCompleteRef.current?.();
  }, []);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      removeBootSplash();
    });
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    if (mode === 'loader') {
      return;
    }

    if (shouldSkipFluentraIntro()) {
      finishIntro();
      return;
    }

    const minTimer = window.setTimeout(() => {
      setMinDurationElapsed(true);
    }, 3150);

    return () => {
      window.clearTimeout(minTimer);
    };
  }, [finishIntro, mode]);

  useEffect(() => {
    if (mode !== 'intro') return;
    if (minDurationElapsed && readyToFinish) {
      setPhase((prev) => (prev === 'entering' ? 'fading' : prev));
    }
  }, [minDurationElapsed, mode, readyToFinish]);

  useEffect(() => {
    if (mode !== 'intro' || phase !== 'fading') return;
    const completeTimer = window.setTimeout(() => {
      finishIntro();
    }, 500);

    return () => {
      window.clearTimeout(completeTimer);
    };
  }, [finishIntro, mode, phase]);

  if (mode === 'intro' && phase === 'done') {
    return null;
  }

  const isLoader = mode === 'loader';
  const resolvedStatus =
    statusLabel ||
    (isLoader ? 'Waking up Fluentra studio...' : 'Entering your English studio...');

  return (
    <div
      role={isLoader ? 'status' : 'region'}
      aria-live={isLoader ? 'polite' : undefined}
      aria-label={isLoader ? resolvedStatus : 'Fluentra Mobile Introduction'}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        backgroundColor: '#07030D',
        color: '#ffffff',
      }}
      className={`min-h-dvh w-full flex flex-col justify-between bg-[#07030D] text-white select-none overflow-hidden touch-none pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.75rem,env(safe-area-inset-bottom))] px-5 sm:px-8 transition-opacity duration-500 ease-out ${
        !isLoader && phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Cool Neon-Pink & Deep Orchid Shaded Dark Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(236,72,153,0.26)_0%,rgba(168,85,247,0.16)_36%,rgba(13,5,22,0.92)_74%,#07030D_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[110vw] max-w-[460px] h-64 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(244,114,182,0.22)_0%,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-pink-400/70 to-transparent"
      />

      {/* Top Mobile Safe-Area Bar */}
      <header className="relative z-10 flex items-center justify-between min-h-[44px] max-w-md w-full mx-auto">
        <div className="inline-flex items-center gap-2 text-[11px] font-mono tracking-[0.18em] uppercase text-pink-300">
          <span className="w-1.5 h-1.5 rounded-full bg-[#FF2E93] shadow-[0_0_10px_#FF2E93]" />
          <span>Fluency Platform</span>
        </div>

        {!isLoader && (
          <button
            type="button"
            onClick={() => {
              setPhase('fading');
            }}
            className="min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-end text-xs text-pink-200/80 hover:text-white transition-colors cursor-pointer"
          >
            Skip
          </button>
        )}
      </header>

      {/* Centerpiece: Pink Neon-Dark Shaded Animated Fluentra Crest & Wordmark */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center text-center max-w-sm sm:max-w-md w-full mx-auto py-6 space-y-6">
        <div className="relative flex items-center justify-center">
          {/* Secondary orchid-pink ambient halo */}
          <motion.div
            aria-hidden="true"
            animate={{ opacity: [0.55, 0.9, 0.55], scale: [0.97, 1.05, 0.97] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute w-24 h-24 sm:w-28 sm:h-28 rounded-[26px] bg-gradient-to-tr from-[#FF2E93]/35 via-[#EC4899]/22 to-[#A855F7]/32 will-change-transform"
          />

          {/* Fluentra Crest (Solid from frame 1 for zero jump from #boot-splash) */}
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-[22px] sm:rounded-[26px] p-[1.5px] bg-gradient-to-br from-[#FF3B9A] via-[#EC4899] to-[#8B5CF6] shadow-[0_0_38px_-6px_rgba(236,72,153,0.72),0_12px_30px_-8px_rgba(168,85,247,0.5)]">
            <div className="w-full h-full rounded-[20px] sm:rounded-[24px] bg-gradient-to-br from-[#190826] via-[#280B3B] to-[#0D0417] flex items-center justify-center overflow-hidden">
              <svg
                viewBox="0 0 512 512"
                className="w-12 h-12 sm:w-14 sm:h-14"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="55%" stopColor="#FBCFE8" />
                    <stop offset="100%" stopColor="#F472B6" />
                  </linearGradient>
                </defs>
                <path d={FLUENTRA_F_PATH} fill={`url(#${gradientId})`} />
                <motion.circle
                  cx="384"
                  cy="128"
                  r="30"
                  fill="#FF2E93"
                  animate={{ opacity: [0.82, 1, 0.82] }}
                  transition={{ duration: 2.0, repeat: Infinity, ease: 'easeInOut' }}
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Neon-Pink Voice Fluency Wave Bars */}
        <div
          aria-hidden="true"
          className="h-6 flex items-center justify-center gap-1.5"
        >
          {VOICE_WAVE_BARS.map((bar, idx) => (
            <motion.span
              key={idx}
              className="w-1 rounded-full bg-gradient-to-t from-[#A855F7] via-[#EC4899] to-[#F9A8D4] origin-center will-change-transform"
              style={{ height: '22px' }}
              initial={{ scaleY: bar.base }}
              animate={{
                scaleY: [bar.base, bar.peak, bar.base * 0.8, bar.base],
              }}
              transition={{
                duration: 1.25,
                repeat: Infinity,
                delay: bar.delay,
                ease: 'easeInOut',
              }}
            />
          ))}
        </div>

        {/* Animated "Fluentra" Wordmark with Pinky Cool Neon-Dark Glow */}
        <div className="space-y-2.5 w-full">
          <div className="relative inline-flex items-center justify-center py-1 max-w-full">
            <motion.div
              aria-hidden="true"
              animate={{ opacity: [0.58, 0.92, 0.58], scale: [0.98, 1.04, 0.98] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute -inset-x-8 -inset-y-3 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(236,72,153,0.4)_0%,rgba(168,85,247,0.16)_48%,transparent_75%)] will-change-transform"
            />
            <h1
              className="relative font-display text-4xl sm:text-5xl tracking-[0.14em] leading-none"
              style={{
                color: '#FDF2F8',
                textShadow:
                  '0 0 24px rgba(236, 72, 153, 0.78), 0 0 10px rgba(244, 114, 182, 0.5)',
              }}
            >
              Fluentra
            </h1>
          </div>

          <p className="text-xs sm:text-sm tracking-[0.14em] text-fuchsia-200/90 uppercase">
            Your World. Your Language.
          </p>
        </div>
      </main>

      {/* Bottom Mobile Safe-Area Progress & Status Dock */}
      <footer className="relative z-10 flex flex-col items-center gap-2.5 max-w-xs w-full mx-auto">
        <div
          aria-hidden="true"
          className="w-44 sm:w-52 h-1 rounded-full bg-pink-950/70 border border-pink-500/20 overflow-hidden"
        >
          {isLoader ? (
            <motion.div
              className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#A855F7] via-[#FF2E93] to-[#F9A8D4] will-change-transform"
              initial={{ x: '-100%' }}
              animate={{ x: '220%' }}
              transition={{
                duration: 1.35,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          ) : (
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#A855F7] via-[#FF2E93] to-[#F9A8D4] shadow-[0_0_12px_rgba(236,72,153,0.7)]"
              initial={{ width: '10%' }}
              animate={{ width: '100%' }}
              transition={{ duration: 3.05, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
        </div>
        <p className="text-[11px] sm:text-xs text-pink-200/80 text-center tracking-wide">
          {resolvedStatus}
        </p>
      </footer>
    </div>
  );
};
