/** Describes a sudoku-like board: `size` x `size` cells split into boxes of `boxRows` x `boxCols`. */
export interface GridSpec {
  size: number;
  boxRows: number;
  boxCols: number;
}

/** Row-major grid of digits; 0 means empty. */
export type Grid = number[][];

export interface Cell {
  row: number;
  col: number;
}

export interface Puzzle {
  spec: GridSpec;
  /** The full, valid solution. */
  solution: Grid;
  /** The starting grid (0 = hole). It has exactly one solution. */
  givens: Grid;
  /** Number of empty cells in `givens`. */
  holes: number;
}

export type UnitKind = 'row' | 'col' | 'box';
