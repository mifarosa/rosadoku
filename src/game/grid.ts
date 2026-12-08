import { Rng, range, shuffle } from './rng';
import { Cell, Grid, GridSpec, UnitKind } from './types';

export const GRID_4: GridSpec = { size: 4, boxRows: 2, boxCols: 2 };
export const GRID_6: GridSpec = { size: 6, boxRows: 2, boxCols: 3 };
export const GRID_9: GridSpec = { size: 9, boxRows: 3, boxCols: 3 };

export function emptyGrid(size: number): Grid {
  return Array.from({ length: size }, () => new Array<number>(size).fill(0));
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.slice());
}

/** Index of the box containing (row, col), counted row-major over boxes. */
export function boxIndex(spec: GridSpec, row: number, col: number): number {
  const boxesPerRow = spec.size / spec.boxCols;
  return Math.floor(row / spec.boxRows) * boxesPerRow + Math.floor(col / spec.boxCols);
}

export interface Unit {
  kind: UnitKind;
  index: number;
  cells: Cell[];
}

/** The row, column and box that contain (row, col). */
export function unitsOf(spec: GridSpec, row: number, col: number): Unit[] {
  const { size, boxRows, boxCols } = spec;
  const rowCells = range(size).map((c) => ({ row, col: c }));
  const colCells = range(size).map((r) => ({ row: r, col }));
  const r0 = Math.floor(row / boxRows) * boxRows;
  const c0 = Math.floor(col / boxCols) * boxCols;
  const boxCells: Cell[] = [];
  for (let r = r0; r < r0 + boxRows; r++) {
    for (let c = c0; c < c0 + boxCols; c++) boxCells.push({ row: r, col: c });
  }
  return [
    { kind: 'row', index: row, cells: rowCells },
    { kind: 'col', index: col, cells: colCells },
    { kind: 'box', index: boxIndex(spec, row, col), cells: boxCells },
  ];
}

/** True when every cell of the unit holds a digit. */
export function isUnitFull(grid: Grid, unit: Unit): boolean {
  return unit.cells.every((c) => grid[c.row][c.col] !== 0);
}

/**
 * Builds a random valid solution: a shifted base pattern, then random digit relabeling and
 * shuffling of row bands / rows inside a band / column stacks / columns inside a stack.
 * All of these transforms preserve validity.
 */
export function generateSolution(spec: GridSpec, rng: Rng): Grid {
  const { size, boxRows, boxCols } = spec;
  const digitMap = shuffle(range(size).map((i) => i + 1), rng);

  const rowOrder: number[] = [];
  for (const band of shuffle(range(size / boxRows), rng)) {
    for (const i of shuffle(range(boxRows), rng)) rowOrder.push(band * boxRows + i);
  }
  const colOrder: number[] = [];
  for (const stack of shuffle(range(size / boxCols), rng)) {
    for (const j of shuffle(range(boxCols), rng)) colOrder.push(stack * boxCols + j);
  }

  const pattern = (r: number, c: number) =>
    (boxCols * (r % boxRows) + Math.floor(r / boxRows) + c) % size;

  return rowOrder.map((r) => colOrder.map((c) => digitMap[pattern(r, c)]));
}

/** Validates a completely filled grid against the sudoku rules. */
export function isValidSolution(spec: GridSpec, grid: Grid): boolean {
  const { size } = spec;
  const want = range(size).map((i) => i + 1).join(',');
  const key = (cells: number[]) => cells.slice().sort((a, b) => a - b).join(',');
  for (let i = 0; i < size; i++) {
    if (key(grid[i]) !== want) return false;
    if (key(grid.map((row) => row[i])) !== want) return false;
  }
  for (let br = 0; br < size; br += spec.boxRows) {
    for (let bc = 0; bc < size; bc += spec.boxCols) {
      const cells: number[] = [];
      for (let r = br; r < br + spec.boxRows; r++) {
        for (let c = bc; c < bc + spec.boxCols; c++) cells.push(grid[r][c]);
      }
      if (key(cells) !== want) return false;
    }
  }
  return true;
}
