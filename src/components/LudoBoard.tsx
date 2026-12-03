import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { HOME_BASES, buildTrackCells, type PlayerColor } from '../board/boardConfig';
import { CenterHome } from './CenterHome';
import { HomeBase } from './HomeBase';
import { TrackCell } from './TrackCell';

/**
 * Static Tailwind grid-line placement lookup arrays (1-indexed for CSS Grid).
 * Kept explicit so Tailwind scans every class name with zero inline styles.
 */
const ROW_START_CLASSES = [
  'row-start-1',
  'row-start-2',
  'row-start-3',
  'row-start-4',
  'row-start-5',
  'row-start-6',
  'row-start-7',
  'row-start-8',
  'row-start-9',
  'row-start-10',
  'row-start-11',
  'row-start-12',
  'row-start-13',
  'row-start-14',
  'row-start-15',
] as const;

const COL_START_CLASSES = [
  'col-start-1',
  'col-start-2',
  'col-start-3',
  'col-start-4',
  'col-start-5',
  'col-start-6',
  'col-start-7',
  'col-start-8',
  'col-start-9',
  'col-start-10',
  'col-start-11',
  'col-start-12',
  'col-start-13',
  'col-start-14',
  'col-start-15',
] as const;

const HOME_BASE_GRID_CLASSES: Record<string, string> = {
  red: 'row-start-1 row-span-6 col-start-1 col-span-6',
  green: 'row-start-1 row-span-6 col-start-10 col-span-6',
  blue: 'row-start-10 row-span-6 col-start-1 col-span-6',
  yellow: 'row-start-10 row-span-6 col-start-10 col-span-6',
};

const ACTIVE_CORNER_RING: Record<PlayerColor, string> = {
  red: 'top-0 left-0 ring-[#FF5B57]',
  green: 'top-0 right-0 ring-[#4ADE80]',
  blue: 'bottom-0 left-0 ring-[#60A5FA]',
  yellow: 'bottom-0 right-0 ring-[#FDE047]',
};

interface LudoBoardProps {
  activeColor?: PlayerColor;
  shellClassName?: string;
  children?: ReactNode;
}

/**
 * Traditional symmetrical 15x15 classic Indian Ludo board (preserved from Stage 1)
 * with an aligned overlay slot for interactive tokens, destination highlights, and effects.
 */
export function LudoBoard({
  activeColor,
  shellClassName = 'ludo-board-shell',
  children,
}: LudoBoardProps) {
  const trackCells = useMemo(() => buildTrackCells(), []);

  return (
    <div
      data-testid="ludo-board-frame"
      className={`${shellClassName} ludo-board-frame relative flex shrink-0 items-center justify-center rounded-xl p-[5px] sm:rounded-[18px] sm:p-[7px]`}
    >
      {/* Crisp dark inner border framing the 15x15 playing grid */}
      <div className="relative h-full w-full rounded-[9px] border-2 border-[#1E293B] sm:rounded-[11px]">
        <div
          role="region"
          aria-label="Classic Indian Ludo Board"
          data-testid="ludo-board-grid"
          className="grid h-full w-full grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-[repeat(15,minmax(0,1fr))] gap-[1px] overflow-hidden rounded-[7px] bg-[#243044] sm:rounded-[9px]"
        >
          {/* Four 6x6 Corner Home Bases */}
          {HOME_BASES.map((base) => (
            <HomeBase
              key={base.color}
              base={base}
              gridPositionClass={HOME_BASE_GRID_CLASSES[base.color]}
            />
          ))}

          {/* 72 Track & Home Lane Cells (52 white/safe outer track + 20 coloured home lane cells) */}
          {trackCells.map((cell) => (
            <TrackCell
              key={`${cell.row}-${cell.col}`}
              cell={cell}
              gridPositionClass={`${ROW_START_CLASSES[cell.row]} ${COL_START_CLASSES[cell.col]}`}
            />
          ))}

          {/* 3x3 Centre Finish Area */}
          <CenterHome gridPositionClass="row-start-7 row-span-3 col-start-7 col-span-3" />
        </div>

        {/* Subtle luminous active-yard indicator over the active player's 6x6 corner */}
        {activeColor && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute h-[40%] w-[40%] rounded-[7px] ring-4 ring-inset ${ACTIVE_CORNER_RING[activeColor]} transition-opacity duration-300`}
          />
        )}

        {/* Exact 1:1 coordinate overlay for legal destination highlights, 3D map-pin tokens, and sparkles */}
        {children && (
          <div className="pointer-events-none absolute inset-0 z-10">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
