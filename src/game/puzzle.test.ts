import { describe, expect, it } from 'vitest';
import { levelConfig } from './difficulty';
import { GRID_4, GRID_6, GRID_9 } from './grid';
import { generatePuzzle } from './puzzle';
import { createRng } from './rng';
import { countSolutions } from './solver';

describe('generatePuzzle', () => {
  it('reaches the hole target on 4x4 and 6x6 and keeps a unique solution', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const p4 = generatePuzzle(GRID_4, 8, createRng(seed));
      expect(p4.holes).toBe(8);
      expect(countSolutions(GRID_4, p4.givens)).toBe(1);

      const p6 = generatePuzzle(GRID_6, 20, createRng(seed));
      expect(p6.holes).toBeGreaterThanOrEqual(18);
      expect(countSolutions(GRID_6, p6.givens)).toBe(1);
    }
  });

  it('keeps givens consistent with the solution and counts holes correctly', () => {
    const p = generatePuzzle(GRID_9, 40, createRng(11));
    let holes = 0;
    p.givens.forEach((row, r) =>
      row.forEach((v, c) => {
        if (v === 0) holes++;
        else expect(v).toBe(p.solution[r][c]);
      }),
    );
    expect(holes).toBe(p.holes);
    expect(p.holes).toBeLessThanOrEqual(40);
    expect(countSolutions(GRID_9, p.givens)).toBe(1);
  });

  it('generates the hardest configured 9x9 level with a unique solution', () => {
    const cfg = levelConfig(36);
    const p = generatePuzzle(cfg.spec, cfg.holes, createRng(21));
    expect(p.holes).toBeGreaterThan(40);
    expect(countSolutions(cfg.spec, p.givens)).toBe(1);
  });
});
