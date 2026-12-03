import { ArrowLeft } from 'lucide-react';
import { FourColorDiamond } from './BoardIcons';

interface HowToPlayScreenProps {
  onBack: () => void;
}

interface RuleItem {
  id: string;
  title: string;
  body: string;
  illustration: React.ReactNode;
}

const RULES: readonly RuleItem[] = [
  {
    id: 'roll-dice',
    title: '1. Rolling the Dice',
    body: 'Each player has their own 3D dice beside their corner. Tap your highlighted dice on your turn to roll 1 to 6. Rolling a 6 grants a bonus roll, while three 6s in a row passes the turn.',
    illustration: (
      <svg viewBox="0 0 44 44" aria-hidden="true" className="h-11 w-11 shrink-0">
        <rect x="4" y="4" width="36" height="36" rx="9" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
        <circle cx="14" cy="14" r="3" fill="#0F172A" />
        <circle cx="30" cy="14" r="3" fill="#0F172A" />
        <circle cx="14" cy="22" r="3" fill="#0F172A" />
        <circle cx="30" cy="22" r="3" fill="#0F172A" />
        <circle cx="14" cy="30" r="3" fill="#0F172A" />
        <circle cx="30" cy="30" r="3" fill="#0F172A" />
      </svg>
    ),
  },
  {
    id: 'release-token',
    title: '2. Releasing a Token',
    body: 'All four map-pin tokens start inside your coloured home base. Roll a 6 and tap a glowing token in your base to move it onto your coloured starting square.',
    illustration: (
      <svg viewBox="0 0 44 44" aria-hidden="true" className="h-11 w-11 shrink-0">
        <rect x="4" y="4" width="36" height="36" rx="8" fill="#E52421" />
        <rect x="9" y="9" width="26" height="26" rx="5" fill="#FFFFFF" />
        <path
          d="M22 10 C16.8 10 13 13.8 13 19 C13 24.4 18.8 30.2 21.6 34.4 C21.8 34.8 22.2 34.8 22.4 34.4 C25.2 30.2 31 24.4 31 19 C31 13.8 27.2 10 22 10 Z"
          fill="#E52421"
          stroke="#5C0B09"
          strokeWidth="1.4"
        />
        <circle cx="22" cy="18.8" r="5" fill="#FFFFFF" />
        <circle cx="22" cy="18.8" r="3" fill="#E52421" />
      </svg>
    ),
  },
  {
    id: 'move-tokens',
    title: '3. Moving Tokens',
    body: 'After rolling, legal tokens glow and their target squares are highlighted. Tap a glowing token to hop cell-by-cell clockwise around the white track.',
    illustration: (
      <svg viewBox="0 0 44 44" aria-hidden="true" className="h-11 w-11 shrink-0">
        <rect x="3" y="14" width="12" height="16" rx="2" fill="#FFFFFF" stroke="#475569" strokeWidth="1.4" />
        <rect x="16" y="14" width="12" height="16" rx="2" fill="#FFFFFF" stroke="#475569" strokeWidth="1.4" />
        <rect x="29" y="14" width="12" height="16" rx="2" fill="#DCFCE7" stroke="#1EA849" strokeWidth="1.8" />
        <path d="M9 12 Q22 2 35 12" fill="none" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" />
        <polygon points="35,12 31,9 36,7" fill="#FDE047" />
      </svg>
    ),
  },
  {
    id: 'capture-opponents',
    title: '4. Capturing Opponents',
    body: 'Land on an unprotected square occupied by an opponent to capture their token. The captured token returns to its home base, and you immediately earn a bonus roll!',
    illustration: (
      <svg viewBox="0 0 44 44" aria-hidden="true" className="h-11 w-11 shrink-0">
        <circle cx="22" cy="22" r="16" fill="none" stroke="#EF4444" strokeWidth="2.2" strokeDasharray="4 3" />
        <path
          d="M22 9 C17.5 9 14.5 12.2 14.5 16.5 C14.5 21 19.2 26 21.6 29.8 C21.8 30.2 22.2 30.2 22.4 29.8 C24.8 26 29.5 21 29.5 16.5 C29.5 12.2 26.5 9 22 9 Z"
          fill="#1E75E6"
          stroke="#0A2959"
          strokeWidth="1.3"
        />
        <circle cx="22" cy="16.4" r="4" fill="#FFFFFF" />
        <circle cx="22" cy="16.4" r="2.2" fill="#1E75E6" />
      </svg>
    ),
  },
  {
    id: 'safe-squares',
    title: '5. Safe Squares',
    body: 'The 4 coloured starting squares and 4 star-marked track squares are safe zones. Tokens resting on a safe square cannot be captured and multiple players can share them.',
    illustration: (
      <svg viewBox="0 0 44 44" aria-hidden="true" className="h-11 w-11 shrink-0">
        <rect x="6" y="6" width="32" height="32" rx="6" fill="#FFFFFF" stroke="#334155" strokeWidth="1.8" />
        <path
          d="M22 11l3.2 6.5 7.2 1.05-5.2 5.06 1.23 7.16L22 27.38l-6.43 3.39 1.23-7.16-5.2-5.06 7.2-1.05L22 11z"
          fill="#CBD5E1"
          stroke="#334155"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'home-lane',
    title: '6. Entering the Home Lane',
    body: 'After completing one full lap, follow the coloured arrow into your private 5-square home lane where opponents cannot reach you. You must roll the exact number needed to enter the centre triangle.',
    illustration: (
      <svg viewBox="0 0 44 44" aria-hidden="true" className="h-11 w-11 shrink-0">
        <rect x="4" y="14" width="11" height="16" rx="2" fill="#FFFFFF" stroke="#334155" strokeWidth="1.2" />
        <rect x="16" y="14" width="11" height="16" rx="2" fill="#F7C600" stroke="#A16207" strokeWidth="1.2" />
        <rect x="28" y="14" width="11" height="16" rx="2" fill="#F7C600" stroke="#A16207" strokeWidth="1.2" />
        <path d="M7 22h5m0 0-2-2m2 2-2 2" fill="none" stroke="#CA8A04" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'winning',
    title: '7. Winning the Game',
    body: 'Each time a token reaches your coloured centre home triangle, you earn a bonus roll and a sparkle celebration. The first player to bring all 4 tokens home wins LUDO CLASSIC!',
    illustration: (
      <svg viewBox="0 0 44 44" aria-hidden="true" className="h-11 w-11 shrink-0">
        <polygon points="4,4 40,4 22,22" fill="#1EA849" />
        <polygon points="40,4 40,40 22,22" fill="#F7C600" />
        <polygon points="40,40 4,40 22,22" fill="#1E75E6" />
        <polygon points="4,40 4,4 22,22" fill="#E52421" />
        <circle cx="22" cy="22" r="7" fill="#FFFDF5" stroke="#1E293B" strokeWidth="1.4" />
        <circle cx="22" cy="22" r="4.5" fill="#F5C542" />
      </svg>
    ),
  },
];

/**
 * Illustrated How to Play guide explaining all core classic Indian Ludo rules.
 */
export function HowToPlayScreen({ onBack }: HowToPlayScreenProps) {
  return (
    <section
      data-testid="how-to-play-screen"
      aria-label="How to Play LUDO CLASSIC"
      className="relative z-10 flex max-h-[94dvh] w-full max-w-[500px] flex-col gap-3.5 px-3"
    >
      <header className="flex shrink-0 items-center justify-between gap-2">
        <button
          type="button"
          data-testid="howto-back-btn"
          aria-label="Back to Main Menu"
          onClick={onBack}
          className="flex min-h-[42px] min-w-[42px] cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#0F2044]/95 text-slate-200 transition-colors hover:border-[#FDE68A]/45 hover:text-[#FDE68A]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2">
          <FourColorDiamond />
          <h1 className="font-display text-xl font-extrabold tracking-[0.14em] text-[#FDE68A] sm:text-2xl">
            HOW TO PLAY
          </h1>
          <FourColorDiamond />
        </div>

        <span className="w-[42px]" aria-hidden="true" />
      </header>

      <div className="flex flex-col gap-2.5 overflow-y-auto rounded-2xl border border-[#FDE68A]/25 bg-[#0F2044]/95 p-4 shadow-[0_22px_52px_rgba(2,6,23,0.72)] sm:p-5">
        {RULES.map((rule) => (
          <article
            key={rule.id}
            data-testid={`rule-${rule.id}`}
            className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-[#0A1734] p-3.5"
          >
            <div className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#132954] p-1">
              {rule.illustration}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-[#FDE68A]">{rule.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-200">
                {rule.body}
              </p>
            </div>
          </article>
        ))}

        <button
          type="button"
          onClick={onBack}
          className="mt-1 min-h-[46px] w-full shrink-0 cursor-pointer rounded-xl bg-[#D9A74A] px-4 py-2.5 text-sm font-bold text-[#08132B] transition-colors hover:bg-[#E5B85B]"
        >
          Got It
        </button>
      </div>
    </section>
  );
}
