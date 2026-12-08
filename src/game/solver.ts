import { boxIndex, cloneGrid } from './grid';
import { Grid, GridSpec } from './types';

function popcount(x: number): number {
  let n = 0;
  while (x) {
    x &= x - 1;
    n++;
  }
  return n;
}

/**
 * Backtracking search with bitmask candidates and "fewest candidates first" cell choice.
 * Calls `onSolution` for each solution found; stops when it returns true.
 */
function search(spec: GridSpec, input: Grid, onSolution: (grid: Grid) => boolean): void {
  const { size } = spec;
  const grid = cloneGrid(input);
  const rows = new Array<number>(size).fill(0);
  const cols = new Array<number>(size).fill(0);
  const boxes = new Array<number>(size).fill(0);
  const full = (1 << size) - 1; // bit d-1 set means digit d is used

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const d = grid[r][c];
      if (!d) continue;
      const bit = 1 << (d - 1);
      const b = boxIndex(spec, r, c);
      // Contradicting givens mean there is no solution at all.
      if (rows[r] & bit || cols[c] & bit || boxes[b] & bit) return;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
    }
  }

  const recurse = (): boolean => {
    let bestR = -1;
    let bestC = -1;
    let bestMask = 0;
    let bestCount = size + 1;
    for (let r = 0; r < size && bestCount > 1; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c]) continue;
        const mask = full & ~(rows[r] | cols[c] | boxes[boxIndex(spec, r, c)]);
        const count = popcount(mask);
        if (count < bestCount) {
          bestCount = count;
          bestR = r;
          bestC = c;
          bestMask = mask;
          if (count <= 1) break;
        }
      }
    }
    if (bestR === -1) return onSolution(grid); // no empty cell left
    if (bestCount === 0) return false; // dead end

    const b = boxIndex(spec, bestR, bestC);
    for (let d = 1; d <= size; d++) {
      const bit = 1 << (d - 1);
      if (!(bestMask & bit)) continue;
      grid[bestR][bestC] = d;
      rows[bestR] |= bit;
      cols[bestC] |= bit;
      boxes[b] |= bit;
      const stop = recurse();
      rows[bestR] &= ~bit;
      cols[bestC] &= ~bit;
      boxes[b] &= ~bit;
      grid[bestR][bestC] = 0;
      if (stop) return true;
    }
    return false;
  };

  recurse();
}

/** Counts solutions, stopping early once `limit` is reached. Use limit 2 to test uniqueness. */
export function countSolutions(spec: GridSpec, grid: Grid, limit = 2): number {
  let count = 0;
  search(spec, grid, () => {
    count++;
    return count >= limit;
  });
  return count;
}

/** Returns the first solution found, or null when the grid is unsolvable. */
export function solve(spec: GridSpec, grid: Grid): Grid | null {
  let found: Grid | null = null;
  search(spec, grid, (g) => {
    found = cloneGrid(g);
    return true;
  });
  return found;
}
