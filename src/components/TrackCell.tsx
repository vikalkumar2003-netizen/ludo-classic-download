import type { PlayerColor, TrackCellConfig } from '../board/boardConfig';
import { PLAYER_THEMES } from '../board/boardConfig';
import { EntryArrowIcon, StarIcon } from './BoardIcons';

interface TrackCellProps {
  cell: TrackCellConfig;
  gridPositionClass: string;
}

const CELL_BG_BY_COLOR: Record<PlayerColor, string> = {
  red: 'bg-[#E52421]',
  green: 'bg-[#1EA849]',
  yellow: 'bg-[#F7C600]',
  blue: 'bg-[#1E75E6]',
};

/**
 * Renders one symmetrical 1x1 cell on the classic white cross track or coloured home lane.
 */
export function TrackCell({ cell, gridPositionClass }: TrackCellProps) {
  const isColoredCell = (cell.kind === 'start' || cell.kind === 'home-lane') && cell.color;
  const bgClass = isColoredCell && cell.color ? CELL_BG_BY_COLOR[cell.color] : 'bg-[#FCFDFE]';
  const theme = cell.color ? PLAYER_THEMES[cell.color] : undefined;

  return (
    <div
      data-testid={`cell-${cell.row}-${cell.col}`}
      data-row={cell.row}
      data-col={cell.col}
      data-cell-kind={cell.kind}
      data-safe={cell.isSafe ? 'true' : 'false'}
      data-color={cell.color ?? 'white'}
      className={`${gridPositionClass} ${bgClass} relative flex items-center justify-center overflow-hidden`}
    >
      {cell.kind === 'start' && (
        <StarIcon variant="on-color" strokeColor={theme?.starStroke} />
      )}

      {cell.kind === 'safe' && <StarIcon variant="on-white" />}

      {cell.kind === 'home-entry' && cell.entryDirection && theme && (
        <EntryArrowIcon direction={cell.entryDirection} fill={theme.arrowStroke} />
      )}
    </div>
  );
}
