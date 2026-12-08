import { describe, expect, it } from 'vitest';
import { levelConfig } from './difficulty';

describe('levelConfig', () => {
  it('uses 4x4, 6x6 and 9x9 boards in order', () => {
    expect(levelConfig(1).spec.size).toBe(4);
    expect(levelConfig(4).spec.size).toBe(4);
    expect(levelConfig(5).spec.size).toBe(6);
    expect(levelConfig(18).spec.size).toBe(6);
    expect(levelConfig(19).spec.size).toBe(9);
    expect(levelConfig(36).spec.size).toBe(9);
  });

  it('starts and ends each band at its configured values', () => {
    expect(levelConfig(5)).toMatchObject({ holes: 9, floodSeconds: 90 });
    expect(levelConfig(18)).toMatchObject({ holes: 24, floodSeconds: 55 });
    expect(levelConfig(19)).toMatchObject({ holes: 32, floodSeconds: 170 });
  });

  it('adds holes monotonically inside a band', () => {
    for (let l = 6; l <= 18; l++) {
      expect(levelConfig(l).holes).toBeGreaterThanOrEqual(levelConfig(l - 1).holes);
    }
  });

  it('stays at the hardest settings past the last band and clamps bad input', () => {
    expect(levelConfig(500)).toEqual(levelConfig(36));
    expect(levelConfig(0)).toEqual(levelConfig(1));
  });
});
