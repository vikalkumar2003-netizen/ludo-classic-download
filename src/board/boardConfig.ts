export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';

export type ArrowDirection = 'right' | 'down' | 'left' | 'up';

export interface GridCoord {
  row: number;
  col: number;
}

export interface PlayerTheme {
  id: PlayerColor;
  name: string;
  fill: string;
  border: string;
  accent: string;
  spotRing: string;
  starStroke: string;
  arrowStroke: string;
}

export interface HomeBaseConfig {
  color: PlayerColor;
  rowStart: number; // 0-indexed
  colStart: number; // 0-indexed
  rowSpan: number;
  colSpan: number;
  cornerLabel: string;
}

export type TrackCellKind = 'track' | 'start' | 'safe' | 'home-lane' | 'home-entry';

export interface TrackCellConfig {
  row: number;
  col: number;
  kind: TrackCellKind;
  color?: PlayerColor;
  isSafe: boolean;
  trackIndex?: number;
  homeLaneStep?: number;
  entryDirection?: ArrowDirection;
}

export const BOARD_SIZE = 15;

export const PLAYER_THEMES: Record<PlayerColor, PlayerTheme> = {
  red: {
    id: 'red',
    name: 'Red',
    fill: '#E52421',
    border: '#B31917',
    accent: '#FF5B57',
    spotRing: '#991B1B',
    starStroke: 'rgba(127, 29, 29, 0.4)',
    arrowStroke: '#DC2626',
  },
  green: {
    id: 'green',
    name: 'Green',
    fill: '#1EA849',
    border: '#157A34',
    accent: '#4ADE80',
    spotRing: '#166534',
    starStroke: 'rgba(20, 83, 45, 0.4)',
    arrowStroke: '#16963E',
  },
  yellow: {
    id: 'yellow',
    name: 'Yellow',
    fill: '#F7C600',
    border: '#C49400',
    accent: '#FDE047',
    spotRing: '#A16207',
    starStroke: 'rgba(133, 77, 14, 0.55)',
    arrowStroke: '#CA8A04',
  },
  blue: {
    id: 'blue',
    name: 'Blue',
    fill: '#1E75E6',
    border: '#1656B0',
    accent: '#60A5FA',
    spotRing: '#1E40AF',
    starStroke: 'rgba(30, 58, 138, 0.4)',
    arrowStroke: '#1D6FE0',
  },
};

/**
 * Classic Indian Ludo home base placement:
 * - Red: top-left
 * - Green: top-right
 * - Blue: bottom-left
 * - Yellow: bottom-right
 */
export const HOME_BASES: readonly HomeBaseConfig[] = [
  { color: 'red', rowStart: 0, colStart: 0, rowSpan: 6, colSpan: 6, cornerLabel: 'top-left' },
  { color: 'green', rowStart: 0, colStart: 9, rowSpan: 6, colSpan: 6, cornerLabel: 'top-right' },
  { color: 'blue', rowStart: 9, colStart: 0, rowSpan: 6, colSpan: 6, cornerLabel: 'bottom-left' },
  { color: 'yellow', rowStart: 9, colStart: 9, rowSpan: 6, colSpan: 6, cornerLabel: 'bottom-right' },
] as const;

export const CENTER_HOME_BOUNDS = {
  rowStart: 6,
  colStart: 6,
  rowSpan: 3,
  colSpan: 3,
} as const;

/**
 * Exact 52-square clockwise outer movement loop starting at Red's starting square (row 6, col 1).
 * Ready for Stage 2+ token movement and turn rules.
 */
export const MAIN_TRACK_COORDS: readonly GridCoord[] = [
  // Left arm top row (moving right) — Red start at index 0
  { row: 6, col: 1 },
  { row: 6, col: 2 },
  { row: 6, col: 3 },
  { row: 6, col: 4 },
  { row: 6, col: 5 },
  // Top arm left column (moving up) — Star safe at index 8
  { row: 5, col: 6 },
  { row: 4, col: 6 },
  { row: 3, col: 6 },
  { row: 2, col: 6 },
  { row: 1, col: 6 },
  { row: 0, col: 6 },
  // Top edge turn
  { row: 0, col: 7 },
  { row: 0, col: 8 },
  // Top arm right column (moving down) — Green start at index 13
  { row: 1, col: 8 },
  { row: 2, col: 8 },
  { row: 3, col: 8 },
  { row: 4, col: 8 },
  { row: 5, col: 8 },
  // Right arm top row (moving right) — Star safe at index 21
  { row: 6, col: 9 },
  { row: 6, col: 10 },
  { row: 6, col: 11 },
  { row: 6, col: 12 },
  { row: 6, col: 13 },
  { row: 6, col: 14 },
  // Right edge turn
  { row: 7, col: 14 },
  { row: 8, col: 14 },
  // Right arm bottom row (moving left) — Yellow start at index 26
  { row: 8, col: 13 },
  { row: 8, col: 12 },
  { row: 8, col: 11 },
  { row: 8, col: 10 },
  { row: 8, col: 9 },
  // Bottom arm right column (moving down) — Star safe at index 34
  { row: 9, col: 8 },
  { row: 10, col: 8 },
  { row: 11, col: 8 },
  { row: 12, col: 8 },
  { row: 13, col: 8 },
  { row: 14, col: 8 },
  // Bottom edge turn
  { row: 14, col: 7 },
  { row: 14, col: 6 },
  // Bottom arm left column (moving up) — Blue start at index 39
  { row: 13, col: 6 },
  { row: 12, col: 6 },
  { row: 11, col: 6 },
  { row: 10, col: 6 },
  { row: 9, col: 6 },
  // Left arm bottom row (moving left) — Star safe at index 47
  { row: 8, col: 5 },
  { row: 8, col: 4 },
  { row: 8, col: 3 },
  { row: 8, col: 2 },
  { row: 8, col: 1 },
  { row: 8, col: 0 },
  // Left edge turn
  { row: 7, col: 0 },
  { row: 6, col: 0 },
] as const;

export const CLOCKWISE_COLORS: readonly PlayerColor[] = [
  'red',
  'green',
  'yellow',
  'blue',
] as const;

export const START_TRACK_INDICES: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

/**
 * Traditional 8 safe squares on an Indian Ludo board:
 * - 4 coloured starting squares (indices 0, 13, 26, 39)
 * - 4 star safe squares 8 steps ahead of each start (indices 8, 21, 34, 47)
 */
export const SECONDARY_STAR_INDICES: readonly number[] = [8, 21, 34, 47] as const;

export const SAFE_TRACK_INDICES: ReadonlySet<number> = new Set<number>([
  START_TRACK_INDICES.red,
  START_TRACK_INDICES.green,
  START_TRACK_INDICES.yellow,
  START_TRACK_INDICES.blue,
  ...SECONDARY_STAR_INDICES,
]);

export interface BoardPercentPoint {
  xPct: number;
  yPct: number;
}

const HOME_SPOT_OFFSETS: readonly { rowOffset: number; colOffset: number }[] = [
  { rowOffset: 2.02, colOffset: 2.02 },
  { rowOffset: 2.02, colOffset: 3.98 },
  { rowOffset: 3.98, colOffset: 2.02 },
  { rowOffset: 3.98, colOffset: 3.98 },
];

const CENTER_FINISH_SLOTS: Record<PlayerColor, readonly { row: number; col: number }[]> = {
  red: [
    { row: 7.05, col: 6.42 },
    { row: 7.95, col: 6.42 },
    { row: 7.28, col: 6.88 },
    { row: 7.72, col: 6.88 },
  ],
  green: [
    { row: 6.42, col: 7.05 },
    { row: 6.42, col: 7.95 },
    { row: 6.88, col: 7.28 },
    { row: 6.88, col: 7.72 },
  ],
  yellow: [
    { row: 7.05, col: 8.58 },
    { row: 7.95, col: 8.58 },
    { row: 7.28, col: 8.12 },
    { row: 7.72, col: 8.12 },
  ],
  blue: [
    { row: 8.58, col: 7.05 },
    { row: 8.58, col: 7.95 },
    { row: 8.12, col: 7.28 },
    { row: 8.12, col: 7.72 },
  ],
};

export function cellToPercent(row: number, col: number): BoardPercentPoint {
  return {
    xPct: ((col + 0.5) / BOARD_SIZE) * 100,
    yPct: ((row + 0.5) / BOARD_SIZE) * 100,
  };
}

export function getHomeSpotPosition(color: PlayerColor, spotIndex: number): BoardPercentPoint {
  const base = HOME_BASES.find((b) => b.color === color)!;
  const offset = HOME_SPOT_OFFSETS[spotIndex % 4];
  return {
    xPct: ((base.colStart + offset.colOffset) / BOARD_SIZE) * 100,
    yPct: ((base.rowStart + offset.rowOffset) / BOARD_SIZE) * 100,
  };
}

export function getCenterFinishPosition(color: PlayerColor, slotIndex: number): BoardPercentPoint {
  const slot = CENTER_FINISH_SLOTS[color][slotIndex % 4];
  return {
    xPct: (slot.col / BOARD_SIZE) * 100,
    yPct: (slot.row / BOARD_SIZE) * 100,
  };
}

export function getProgressBoardPosition(
  color: PlayerColor,
  progress: number,
  spotIndex: number,
): BoardPercentPoint {
  if (progress < 0) {
    return getHomeSpotPosition(color, spotIndex);
  }
  if (progress <= 50) {
    const trackIdx = (START_TRACK_INDICES[color] + progress) % MAIN_TRACK_COORDS.length;
    const coord = MAIN_TRACK_COORDS[trackIdx];
    return cellToPercent(coord.row, coord.col);
  }
  if (progress <= 55) {
    const coord = HOME_LANES[color][progress - 51];
    return cellToPercent(coord.row, coord.col);
  }
  return getCenterFinishPosition(color, spotIndex);
}

export function getProgressGridCoord(color: PlayerColor, progress: number): GridCoord | null {
  if (progress < 0 || progress > 55) {
    return null;
  }
  if (progress <= 50) {
    const trackIdx = (START_TRACK_INDICES[color] + progress) % MAIN_TRACK_COORDS.length;
    return MAIN_TRACK_COORDS[trackIdx];
  }
  return HOME_LANES[color][progress - 51];
}

export const HOME_LANES: Record<PlayerColor, readonly GridCoord[]> = {
  red: [
    { row: 7, col: 1 },
    { row: 7, col: 2 },
    { row: 7, col: 3 },
    { row: 7, col: 4 },
    { row: 7, col: 5 },
  ],
  green: [
    { row: 1, col: 7 },
    { row: 2, col: 7 },
    { row: 3, col: 7 },
    { row: 4, col: 7 },
    { row: 5, col: 7 },
  ],
  yellow: [
    { row: 7, col: 13 },
    { row: 7, col: 12 },
    { row: 7, col: 11 },
    { row: 7, col: 10 },
    { row: 7, col: 9 },
  ],
  blue: [
    { row: 13, col: 7 },
    { row: 12, col: 7 },
    { row: 11, col: 7 },
    { row: 10, col: 7 },
    { row: 9, col: 7 },
  ],
};

export const HOME_ENTRY_ARROWS: readonly {
  row: number;
  col: number;
  color: PlayerColor;
  direction: ArrowDirection;
}[] = [
  { row: 7, col: 0, color: 'red', direction: 'right' },
  { row: 0, col: 7, color: 'green', direction: 'down' },
  { row: 7, col: 14, color: 'yellow', direction: 'left' },
  { row: 14, col: 7, color: 'blue', direction: 'up' },
] as const;

export function coordKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function isInsideHomeBase(row: number, col: number): boolean {
  return HOME_BASES.some(
    (base) =>
      row >= base.rowStart &&
      row < base.rowStart + base.rowSpan &&
      col >= base.colStart &&
      col < base.colStart + base.colSpan,
  );
}

export function isInsideCenterHome(row: number, col: number): boolean {
  return (
    row >= CENTER_HOME_BOUNDS.rowStart &&
    row < CENTER_HOME_BOUNDS.rowStart + CENTER_HOME_BOUNDS.rowSpan &&
    col >= CENTER_HOME_BOUNDS.colStart &&
    col < CENTER_HOME_BOUNDS.colStart + CENTER_HOME_BOUNDS.colSpan
  );
}

/**
 * Generates all 72 track cells (52 outer movement squares + 20 coloured home lane squares)
 * in deterministic row-major order for rendering inside the 15x15 CSS Grid.
 */
export function buildTrackCells(): TrackCellConfig[] {
  const trackIndexByCoord = new Map<string, number>();
  MAIN_TRACK_COORDS.forEach((coord, idx) => {
    trackIndexByCoord.set(coordKey(coord.row, coord.col), idx);
  });

  const startColorByCoord = new Map<string, PlayerColor>();
  (Object.keys(START_TRACK_INDICES) as PlayerColor[]).forEach((color) => {
    const coord = MAIN_TRACK_COORDS[START_TRACK_INDICES[color]];
    startColorByCoord.set(coordKey(coord.row, coord.col), color);
  });

  const secondaryStarCoords = new Set<string>(
    SECONDARY_STAR_INDICES.map((idx) => {
      const coord = MAIN_TRACK_COORDS[idx];
      return coordKey(coord.row, coord.col);
    }),
  );

  const homeLaneByCoord = new Map<string, { color: PlayerColor; step: number }>();
  (Object.keys(HOME_LANES) as PlayerColor[]).forEach((color) => {
    HOME_LANES[color].forEach((coord, step) => {
      homeLaneByCoord.set(coordKey(coord.row, coord.col), { color, step });
    });
  });

  const entryArrowByCoord = new Map<
    string,
    { color: PlayerColor; direction: ArrowDirection }
  >();
  HOME_ENTRY_ARROWS.forEach((entry) => {
    entryArrowByCoord.set(coordKey(entry.row, entry.col), {
      color: entry.color,
      direction: entry.direction,
    });
  });

  const cells: TrackCellConfig[] = [];

  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      if (isInsideHomeBase(row, col) || isInsideCenterHome(row, col)) {
        continue;
      }

      const key = coordKey(row, col);
      const trackIndex = trackIndexByCoord.get(key);
      const startColor = startColorByCoord.get(key);
      const homeLane = homeLaneByCoord.get(key);
      const entryArrow = entryArrowByCoord.get(key);

      if (startColor) {
        cells.push({
          row,
          col,
          kind: 'start',
          color: startColor,
          isSafe: true,
          trackIndex,
        });
      } else if (secondaryStarCoords.has(key)) {
        cells.push({
          row,
          col,
          kind: 'safe',
          isSafe: true,
          trackIndex,
        });
      } else if (homeLane) {
        cells.push({
          row,
          col,
          kind: 'home-lane',
          color: homeLane.color,
          isSafe: true,
          homeLaneStep: homeLane.step,
        });
      } else if (entryArrow) {
        cells.push({
          row,
          col,
          kind: 'home-entry',
          color: entryArrow.color,
          isSafe: false,
          trackIndex,
          entryDirection: entryArrow.direction,
        });
      } else {
        cells.push({
          row,
          col,
          kind: 'track',
          isSafe: false,
          trackIndex,
        });
      }
    }
  }

  return cells;
}
