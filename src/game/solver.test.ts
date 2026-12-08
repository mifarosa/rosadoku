import { describe, expect, it } from 'vitest';
import { GRID_4, GRID_9, emptyGrid, generateSolution, isValidSolution } from './grid';
import { createRng } from './rng';
import { countSolutions, solve } from './solver';

describe('solver', () => {
  it('finds many solutions on an empty 4x4 grid (limit respected)', () => {
    expect(countSolutions(GRID_4, emptyGrid(4), 5)).toBe(5);
  });

  it('counts exactly one solution for a full grid', () => {
    const full = generateSolution(GRID_9, createRng(3));
    expect(countSolutions(GRID_9, full)).toBe(1);
  });

  it('solves a grid with holes back to a valid solution', () => {
    const full = generateSolution(GRID_9, createRng(5));
    const holey = full.map((r) => r.slice());
    for (let i = 0; i < 9; i++) holey[i][i] = 0; // diagonal: unique
    const solved = solve(GRID_9, holey);
    expect(solved).not.toBeNull();
    expect(isValidSolution(GRID_9, solved!)).toBe(true);
  });

  it('returns 0 / null for contradicting givens', () => {
    const g = emptyGrid(4);
    g[0][0] = 1;
    g[0][1] = 1;
    expect(countSolutions(GRID_4, g)).toBe(0);
    expect(solve(GRID_4, g)).toBeNull();
  });

  it('returns 0 when an empty cell has no candidate', () => {
    const g = emptyGrid(4);
    g[0] = [1, 2, 3, 0];
    g[1][3] = 4; // (0,3) sees 1,2,3 in its row and 4 in its column
    expect(countSolutions(GRID_4, g)).toBe(0);
  });
});
