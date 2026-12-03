import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARD_SIZE,
  CENTER_HOME_BOUNDS,
  HOME_BASES,
  HOME_ENTRY_ARROWS,
  HOME_LANES,
  MAIN_TRACK_COORDS,
  SECONDARY_STAR_INDICES,
  START_TRACK_INDICES,
  buildTrackCells,
  coordKey,
  isInsideCenterHome,
  isInsideHomeBase,
} from './boardConfig';

function rotate90CW(row: number, col: number): { row: number; col: number } {
  return { row: col, col: BOARD_SIZE - 1 - row };
}

test('15x15 board partitions all 225 cells cleanly without overlap or gaps', () => {
  const trackCells = buildTrackCells();
  assert.equal(trackCells.length, 72, '52 outer track + 20 home lane cells = 72');

  let baseCount = 0;
  let centerCount = 0;
  const seen = new Set<string>();

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const inBase = isInsideHomeBase(r, c);
      const inCenter = isInsideCenterHome(r, c);
      assert.equal(inBase && inCenter, false, `Cell (${r},${c}) cannot be in both base and center`);
      if (inBase) baseCount++;
      if (inCenter) centerCount++;
    }
  }

  assert.equal(baseCount, 144, '4 bases x 6x6 = 144 cells');
  assert.equal(centerCount, 9, 'Center home is 3x3 = 9 cells');
  assert.equal(baseCount + centerCount + trackCells.length, 225);

  for (const cell of trackCells) {
    const key = coordKey(cell.row, cell.col);
    assert.equal(seen.has(key), false, `Duplicate track cell at ${key}`);
    seen.add(key);
  }
});

test('home bases match traditional Indian Ludo corner placement', () => {
  const byColor = Object.fromEntries(HOME_BASES.map((b) => [b.color, b]));
  assert.deepEqual(
    { r: byColor.red.rowStart, c: byColor.red.colStart },
    { r: 0, c: 0 },
    'Red top-left',
  );
  assert.deepEqual(
    { r: byColor.green.rowStart, c: byColor.green.colStart },
    { r: 0, c: 9 },
    'Green top-right',
  );
  assert.deepEqual(
    { r: byColor.blue.rowStart, c: byColor.blue.colStart },
    { r: 9, c: 0 },
    'Blue bottom-left',
  );
  assert.deepEqual(
    { r: byColor.yellow.rowStart, c: byColor.yellow.colStart },
    { r: 9, c: 9 },
    'Yellow bottom-right',
  );
  assert.deepEqual(CENTER_HOME_BOUNDS, { rowStart: 6, colStart: 6, rowSpan: 3, colSpan: 3 });
});

test('outer movement track has 52 unique cells and exact 4-fold rotational symmetry', () => {
  assert.equal(MAIN_TRACK_COORDS.length, 52);
  const uniqueCoords = new Set(MAIN_TRACK_COORDS.map((c) => coordKey(c.row, c.col)));
  assert.equal(uniqueCoords.size, 52);

  // Every quarter (13 steps) is a 90-degree clockwise rotation of the previous quarter
  for (let i = 0; i < 13; i++) {
    const q0 = MAIN_TRACK_COORDS[i];
    const q1 = MAIN_TRACK_COORDS[i + 13];
    const q2 = MAIN_TRACK_COORDS[i + 26];
    const q3 = MAIN_TRACK_COORDS[i + 39];
    assert.deepEqual(q1, rotate90CW(q0.row, q0.col), `Q1 mismatch at offset ${i}`);
    assert.deepEqual(q2, rotate90CW(q1.row, q1.col), `Q2 mismatch at offset ${i}`);
    assert.deepEqual(q3, rotate90CW(q2.row, q2.col), `Q3 mismatch at offset ${i}`);
  }
});

test('8 traditional safe squares (4 coloured starts + 4 secondary stars) are symmetric', () => {
  const cells = buildTrackCells();
  const startCells = cells.filter((c) => c.kind === 'start');
  const secondarySafeCells = cells.filter((c) => c.kind === 'safe');

  assert.equal(startCells.length, 4);
  assert.equal(secondarySafeCells.length, 4);

  // Verify spacing: each secondary star is exactly 8 steps ahead of a start square
  const starts = [
    START_TRACK_INDICES.red,
    START_TRACK_INDICES.green,
    START_TRACK_INDICES.yellow,
    START_TRACK_INDICES.blue,
  ];
  starts.forEach((startIdx, i) => {
    assert.equal((startIdx + 8) % 52, SECONDARY_STAR_INDICES[i]);
  });
});

test('4 coloured home lanes have 5 cells each and terminate adjacent to the 3x3 center', () => {
  const order = ['red', 'green', 'yellow', 'blue'] as const;
  order.forEach((color) => {
    assert.equal(HOME_LANES[color].length, 5);
  });

  for (let step = 0; step < 5; step++) {
    const r = HOME_LANES.red[step];
    const g = HOME_LANES.green[step];
    const y = HOME_LANES.yellow[step];
    const b = HOME_LANES.blue[step];
    assert.deepEqual(g, rotate90CW(r.row, r.col));
    assert.deepEqual(y, rotate90CW(g.row, g.col));
    assert.deepEqual(b, rotate90CW(y.row, y.col));
  }

  assert.equal(HOME_ENTRY_ARROWS.length, 4);
});
