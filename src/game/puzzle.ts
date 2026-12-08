import { cloneGrid, generateSolution } from './grid';
import { Rng, range, shuffle } from './rng';
import { countSolutions } from './solver';
import { GridSpec, Puzzle } from './types';

/**
 * Digs holes in a random solution one cell at a time, keeping a removal only when the puzzle
 * still has exactly one solution. Hard targets may be unreachable, so a few attempts are made and
 * the best result is returned (`holes` tells how many were actually dug).
 */
export function generatePuzzle(
  spec: GridSpec,
  targetHoles: number,
  rng: Rng,
  maxAttempts = 6,
): Puzzle {
  const { size } = spec;
  let best: Puzzle | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const solution = generateSolution(spec, rng);
    const givens = cloneGrid(solution);
    let holes = 0;

    const order = shuffle(range(size * size), rng);
    for (const index of order) {
      if (holes >= targetHoles) break;
      const r = Math.floor(index / size);
      const c = index % size;
      const digit = givens[r][c];
      givens[r][c] = 0;
      if (countSolutions(spec, givens, 2) === 1) holes++;
      else givens[r][c] = digit; // removal made the puzzle ambiguous: put it back
    }

    if (!best || holes > best.holes) best = { spec, solution, givens, holes };
    if (holes >= targetHoles) break;
  }
  return best as Puzzle;
}
