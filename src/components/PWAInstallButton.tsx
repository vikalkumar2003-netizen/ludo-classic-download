import { useState } from 'react';
import {
  ChevronRight,
  Download,
  MoreVertical,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { getInstallButtonLabel } from '../hooks/pwaInstallUtils';

interface PWAInstallButtonProps {
  variant?: 'home' | 'settings';
}

/**
 * Native-styled LUDO CLASSIC install action.
 * - Hides automatically when already launched as an installed standalone app.
 * - Triggers the 1-tap Android/Chrome install sheet immediately when supported.
 * - Falls back to a concise step-by-step phone install guide when the browser
 *   requires installing via its menu (e.g. Android Chrome menu or iOS Safari).
 */
export function PWAInstallButton({ variant = 'home' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, platform, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const buttonLabel = getInstallButtonLabel(platform, isInstallable);

  const handlePress = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome !== 'unavailable') return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'home' ? (
        <button
          type="button"
          data-testid="pwa-install-btn"
          onClick={() => void handlePress()}
          className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#FDE68A]/45 bg-[#122752]/95 px-4 py-2.5 text-sm font-bold text-[#FDE68A] shadow-[0_8px_22px_rgba(2,6,23,0.5)] transition-colors hover:border-[#FDE68A]/75 hover:bg-[#193469] active:scale-[0.98]"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{buttonLabel}</span>
        </button>
      ) : (
        <button
          type="button"
          data-testid="settings-pwa-install-btn"
          onClick={() => void handlePress()}
          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#4ADE80]/35 bg-gradient-to-r from-[#0C2634] to-[#11314A] px-3.5 py-3 text-left transition-colors hover:border-[#4ADE80]/65 hover:brightness-105"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1EA849]/20 text-[#4ADE80]">
              <Download className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white">{buttonLabel}</div>
              <p className="text-[11px] text-slate-300">
                Full-screen home-screen icon &amp; offline play
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
        </button>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          data-testid="pwa-install-guide-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-[380px] rounded-2xl border border-[#FDE68A]/35 bg-[#0F2044] p-5 text-left shadow-[0_24px_64px_rgba(2,6,23,0.85)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D9A74A]/20 text-[#FDE68A]">
                  <Smartphone className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="pwa-install-guide-title"
                    className="font-display text-base font-extrabold tracking-wide text-[#FDE68A]"
                  >
                    INSTALL LUDO CLASSIC
                  </h2>
                  <p className="text-xs text-slate-300">
                    Launch full-screen right from your home screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="pwa-install-guide-close"
                aria-label="Close install instructions"
                onClick={() => setShowGuide(false)}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:border-[#FDE68A]/50 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3 text-xs text-slate-200">
              {platform === 'ios' ? (
                <ol className="flex flex-col gap-2.5 rounded-xl border border-white/10 bg-[#08132B] p-3.5">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D9A74A] text-[11px] font-extrabold text-[#08132B]">
                      1
                    </span>
                    <span>
                      Tap the <strong className="text-white">Share</strong> button{' '}
                      <Share className="inline h-3.5 w-3.5 text-[#FDE68A]" aria-hidden="true" /> in
                      Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D9A74A] text-[11px] font-extrabold text-[#08132B]">
                      2
                    </span>
                    <span>
                      Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D9A74A] text-[11px] font-extrabold text-[#08132B]">
                      3
                    </span>
                    <span>
                      Tap <strong className="text-white">Add</strong> to install Ludo Classic.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="flex flex-col gap-2.5 rounded-xl border border-white/10 bg-[#08132B] p-3.5">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D9A74A] text-[11px] font-extrabold text-[#08132B]">
                      1
                    </span>
                    <span>
                      Open this link in <strong className="text-white">Chrome on Android</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D9A74A] text-[11px] font-extrabold text-[#08132B]">
                      2
                    </span>
                    <span>
                      Tap the Chrome menu{' '}
                      <MoreVertical
                        className="inline h-3.5 w-3.5 text-[#FDE68A]"
                        aria-hidden="true"
                      />{' '}
                      in the top-right corner.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D9A74A] text-[11px] font-extrabold text-[#08132B]">
                      3
                    </span>
                    <span>
                      Tap <strong className="text-white">Install app</strong> (or{' '}
                      <strong className="text-white">Add to Home screen</strong>) and confirm.
                    </span>
                  </li>
                </ol>
              )}

              <p className="text-[11px] leading-relaxed text-slate-400">
                Once installed, LUDO CLASSIC opens full-screen like a native Android app and works
                offline for Pass &amp; Play.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 flex min-h-[42px] w-full cursor-pointer items-center justify-center rounded-xl bg-gradient-to-b from-[#F2C35B] to-[#C88E26] px-4 text-sm font-extrabold text-[#08132B] transition-transform hover:brightness-105 active:scale-[0.98]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
