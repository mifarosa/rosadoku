import { describe, expect, it } from 'vitest';
import { GRID_4, GRID_6, GRID_9, generateSolution, isValidSolution, unitsOf } from './grid';
import { createRng } from './rng';

describe('generateSolution', () => {
  for (const spec of [GRID_4, GRID_6, GRID_9]) {
    it(`produces valid ${spec.size}x${spec.size} solutions`, () => {
      for (let seed = 1; seed <= 50; seed++) {
        expect(isValidSolution(spec, generateSolution(spec, createRng(seed)))).toBe(true);
      }
    });
  }

  it('is deterministic for a given seed and varies between seeds', () => {
    const a = generateSolution(GRID_9, createRng(7));
    expect(generateSolution(GRID_9, createRng(7))).toEqual(a);
    expect(generateSolution(GRID_9, createRng(8))).not.toEqual(a);
  });
});

describe('unitsOf', () => {
  it('returns row, column and box of the right size', () => {
    const [row, col, box] = unitsOf(GRID_6, 3, 4);
    expect(row.cells).toHaveLength(6);
    expect(col.cells).toHaveLength(6);
    expect(box.cells).toHaveLength(6); // 2x3 box
    expect(box.index).toBe(3); // box rows 2-3, box cols 3-5 -> second row of boxes, second box
    expect(box.cells).toContainEqual({ row: 3, col: 4 });
  });
});
