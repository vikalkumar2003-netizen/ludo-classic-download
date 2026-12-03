import type { HomeBaseConfig, PlayerColor } from '../board/boardConfig';
import { PLAYER_THEMES } from '../board/boardConfig';

interface HomeBaseProps {
  base: HomeBaseConfig;
  gridPositionClass: string;
}

const BASE_COLOR_CLASSES: Record<
  PlayerColor,
  {
    yardBg: string;
    innerBorder: string;
    spotBg: string;
    spotRing: string;
  }
> = {
  red: {
    yardBg: 'bg-[#E52421]',
    innerBorder: 'border-[#B31917]/50',
    spotBg: 'bg-[#E52421]',
    spotRing: 'border-[#B31917]',
  },
  green: {
    yardBg: 'bg-[#1EA849]',
    innerBorder: 'border-[#157A34]/50',
    spotBg: 'bg-[#1EA849]',
    spotRing: 'border-[#157A34]',
  },
  yellow: {
    yardBg: 'bg-[#F7C600]',
    innerBorder: 'border-[#C49400]/60',
    spotBg: 'bg-[#F7C600]',
    spotRing: 'border-[#C49400]',
  },
  blue: {
    yardBg: 'bg-[#1E75E6]',
    innerBorder: 'border-[#1656B0]/50',
    spotBg: 'bg-[#1E75E6]',
    spotRing: 'border-[#1656B0]',
  },
};

const TOKEN_SPOT_INDICES = [0, 1, 2, 3] as const;

/**
 * 6x6 coloured home yard with a centred white inner court and 4 circular token spots.
 */
export function HomeBase({ base, gridPositionClass }: HomeBaseProps) {
  const theme = PLAYER_THEMES[base.color];
  const palette = BASE_COLOR_CLASSES[base.color];

  return (
    <div
      data-testid={`home-base-${base.color}`}
      data-color={base.color}
      data-corner={base.cornerLabel}
      aria-label={`${theme.name} home base (${base.cornerLabel})`}
      className={`${gridPositionClass} ${palette.yardBg} ludo-base-sheen relative flex items-center justify-center p-[12%]`}
    >
      {/* Inner crisp white framed court */}
      <div
        className={`relative grid h-full w-full grid-cols-2 grid-rows-2 place-items-center gap-[14%] rounded-xl border-2 ${palette.innerBorder} bg-[#FCFDFE] p-[14%] shadow-md sm:rounded-2xl`}
      >
        {TOKEN_SPOT_INDICES.map((spotIndex) => (
          <div
            key={spotIndex}
            data-testid={`token-spot-${base.color}-${spotIndex}`}
            aria-label={`${theme.name} token spot ${spotIndex + 1}`}
            className={`${palette.spotBg} ${palette.spotRing} ludo-token-spot relative flex aspect-square w-full items-center justify-center rounded-full border-2`}
          >
            {/* Subtle concentric inner ring for tactile classic board-socket polish */}
            <div className="h-[70%] w-[70%] rounded-full border border-white/50" />
          </div>
        ))}
      </div>
    </div>
  );
}
