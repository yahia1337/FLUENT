import React, { useState } from 'react';
import { Download, Share2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);

  // Suppress completely if already running as an installed PWA
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop flow with beforeinstallprompt
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[38px] text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-all active:scale-95 cursor-pointer shadow-xs ${className}`}
        title="Install Fluentra as app"
        aria-label="Install Fluentra application"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{variant === 'full' ? 'Install Fluentra App' : 'Install App'}</span>
      </button>
    );
  }

  // iOS Safari flow (guided step-by-step modal)
  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSModal(true)}
          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[38px] text-xs font-semibold rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-slate-800 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-800 transition-all active:scale-95 cursor-pointer ${className}`}
          title="Install Fluentra on iPhone or iPad"
          aria-label="Install Fluentra on iPhone or iPad"
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0 text-[#1D4ED8] dark:text-sky-400" />
          <span>{variant === 'full' ? 'Install on iPhone' : 'Install App'}</span>
        </button>

        {showIOSModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-4 pb-[max(1rem,env(safe-area-inset-bottom))] animate-in fade-in duration-200"
          >
            <div
              className="fixed inset-0"
              onClick={() => setShowIOSModal(false)}
            />
            <div className="relative w-full max-w-sm rounded-2xl bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-neutral-800 p-5 sm:p-6 shadow-2xl z-10 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#101D35] to-[#1D4ED8] text-white flex items-center justify-center font-bold text-lg shrink-0">
                    F
                  </div>
                  <div>
                    <h3
                      id="ios-install-title"
                      className="text-base font-semibold text-slate-900 dark:text-white"
                    >
                      Install Fluentra
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-neutral-400">
                      Add to Home Screen for fast offline access
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSModal(false)}
                  aria-label="Close"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-neutral-200 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 pt-2 text-xs text-slate-700 dark:text-neutral-300">
                <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 dark:bg-neutral-900/60 border border-slate-200 dark:border-neutral-800">
                  <Share2 className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 mt-0.5 shrink-0" />
                  <p>
                    1. Tap the <strong className="font-semibold text-slate-900 dark:text-white">Share</strong> icon in Safari toolbar.
                  </p>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 dark:bg-neutral-900/60 border border-slate-200 dark:border-neutral-800">
                  <Download className="w-4 h-4 text-[#059669] dark:text-emerald-400 mt-0.5 shrink-0" />
                  <p>
                    2. Scroll down and tap <strong className="font-semibold text-slate-900 dark:text-white">&ldquo;Add to Home Screen&rdquo;</strong>.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSModal(false)}
                className="w-full min-h-[44px] flex items-center justify-center rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-neutral-100 transition-colors cursor-pointer active:scale-95"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
