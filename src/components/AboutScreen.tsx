import { ArrowLeft } from 'lucide-react';
import { FourColorDiamond } from './BoardIcons';

interface AboutScreenProps {
  onBack: () => void;
}

/**
 * Clean About screen showing game name, version, description, and credits.
 */
export function AboutScreen({ onBack }: AboutScreenProps) {
  return (
    <section
      data-testid="about-screen"
      aria-label="About LUDO CLASSIC"
      className="relative z-10 flex max-h-[94dvh] w-full max-w-[440px] flex-col gap-4 px-3"
    >
      <header className="flex shrink-0 items-center justify-between gap-2">
        <button
          type="button"
          data-testid="about-back-btn"
          aria-label="Back to Main Menu"
          onClick={onBack}
          className="flex min-h-[42px] min-w-[42px] cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#0F2044]/95 text-slate-200 transition-colors hover:border-[#FDE68A]/45 hover:text-[#FDE68A]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2">
          <FourColorDiamond />
          <h1 className="font-display text-xl font-extrabold tracking-[0.14em] text-[#FDE68A] sm:text-2xl">
            ABOUT
          </h1>
          <FourColorDiamond />
        </div>

        <span className="w-[42px]" aria-hidden="true" />
      </header>

      <div className="flex flex-col items-center gap-4 overflow-y-auto rounded-2xl border border-[#FDE68A]/25 bg-[#0F2044]/95 p-5 text-center shadow-[0_22px_52px_rgba(2,6,23,0.72)]">
        <div>
          <h2 className="font-display text-2xl font-black tracking-[0.16em] text-[#FDE68A]">
            LUDO CLASSIC
          </h2>
          <p className="mt-1 text-xs font-semibold text-slate-400">
            Version 1.5.0 · Classic Indian Tabletop Edition
          </p>
        </div>

        <p className="text-xs leading-relaxed text-slate-200 sm:text-sm">
          LUDO CLASSIC brings the timeless Indian family board game to phones, tablets, and desktops with a traditional symmetrical 15×15 board, four independent 3D player dice, 3D map-pin tokens, authentic safe squares, and two-phone local Remote Dice support.
        </p>

        {/* Credits Section */}
        <div className="w-full divide-y divide-white/10 rounded-xl border border-white/10 bg-[#0A1734] px-4 py-2 text-left text-xs">
          <div className="flex items-center justify-between py-2.5">
            <span className="font-semibold text-slate-400">Board &amp; Rules</span>
            <span className="font-semibold text-white">Traditional Indian Ludo</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="font-semibold text-slate-400">Design &amp; UI</span>
            <span className="font-semibold text-white">LUDO CLASSIC Studio</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="font-semibold text-slate-400">Audio &amp; Motion</span>
            <span className="font-semibold text-white">Procedural Web Audio &amp; 3D CSS</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="font-semibold text-slate-400">Modes</span>
            <span className="font-semibold text-white">Pass &amp; Play + Local Remote Dice</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] w-full cursor-pointer rounded-xl border border-white/15 bg-white/8 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/15"
        >
          Back to Home
        </button>
      </div>
    </section>
  );
}
