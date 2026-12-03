import { ArrowLeft, ChevronRight, Globe, Users } from 'lucide-react';
import { FourColorDiamond } from './BoardIcons';

interface PlayMenuScreenProps {
  onSelectOffline: () => void;
  onSelectOnline: () => void;
  onBack: () => void;
}

/**
 * Mode selection screen reached from the Home Screen's Play button.
 */
export function PlayMenuScreen({
  onSelectOffline,
  onSelectOnline,
  onBack,
}: PlayMenuScreenProps) {
  return (
    <section
      data-testid="play-menu-screen"
      aria-label="Play Menu"
      className="relative z-10 flex w-full max-w-[440px] flex-col gap-4 px-3"
    >
      {/* Screen Header */}
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid="play-menu-back-btn"
          aria-label="Back to Main Menu"
          onClick={onBack}
          className="flex min-h-[42px] min-w-[42px] cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#0F2044]/95 text-slate-200 transition-colors hover:border-[#FDE68A]/45 hover:text-[#FDE68A]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2">
          <FourColorDiamond />
          <h1 className="font-display text-xl font-extrabold tracking-[0.14em] text-[#FDE68A] sm:text-2xl">
            PLAY MODE
          </h1>
          <FourColorDiamond />
        </div>

        <span className="w-[42px]" aria-hidden="true" />
      </header>

      {/* Mode Cards */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#FDE68A]/25 bg-[#0F2044]/95 p-4 shadow-[0_22px_52px_rgba(2,6,23,0.72)] sm:p-5">
        <button
          type="button"
          data-testid="play-offline-btn"
          onClick={onSelectOffline}
          className="group flex min-h-[82px] w-full cursor-pointer items-center gap-3.5 rounded-xl border border-[#4ADE80]/45 bg-[#0A1734] p-3.5 text-left transition-all hover:border-[#4ADE80] hover:bg-[#11254E] active:scale-[0.985]"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#1EA849] text-white shadow-[0_6px_16px_rgba(30,168,73,0.4)]">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-base font-bold text-white">Offline Pass &amp; Play</div>
            <p className="mt-0.5 text-xs text-slate-300">
              Play 2, 3, or 4 players together on one device
            </p>
          </div>
          <ChevronRight
            className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#FDE68A]"
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          data-testid="play-online-btn"
          onClick={onSelectOnline}
          className="group flex min-h-[82px] w-full cursor-pointer items-center gap-3.5 rounded-xl border border-[#60A5FA]/35 bg-[#0A1734] p-3.5 text-left transition-all hover:border-[#60A5FA]/70 hover:bg-[#11254E] active:scale-[0.985]"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#1E75E6] text-white shadow-[0_6px_16px_rgba(30,117,230,0.4)]">
            <Globe className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-base font-bold text-white">Online Multiplayer</div>
            <p className="mt-0.5 text-xs text-slate-300">
              Play live matches online · Coming soon
            </p>
          </div>
          <ChevronRight
            className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#FDE68A]"
            aria-hidden="true"
          />
        </button>
      </div>
    </section>
  );
}
