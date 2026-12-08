import { GRID_4, GRID_6, GRID_9 } from './grid';
import { GridSpec } from './types';

export interface LevelConfig {
  spec: GridSpec;
  /** Target number of holes (the generator may land slightly under on hard boards). */
  holes: number;
  /** Seconds for the water to rise from 0 to 100 untouched. */
  floodSeconds: number;
}

interface Band {
  maxLevel: number;
  spec: GridSpec;
  holes: [number, number];
  flood: [number, number];
}

/** Difficulty curve: each band interpolates linearly from its first to its last level. */
const BANDS: Band[] = [
  { maxLevel: 4, spec: GRID_4, holes: [4, 8], flood: [60, 60] },
  { maxLevel: 18, spec: GRID_6, holes: [9, 24], flood: [90, 55] },
  { maxLevel: 36, spec: GRID_9, holes: [32, 52], flood: [170, 115] },
];

export function levelConfig(level: number): LevelConfig {
  const lvl = Math.max(1, Math.floor(level));
  let lo = 0;
  for (let i = 0; i < BANDS.length; i++) {
    const band = BANDS[i];
    const isLast = i === BANDS.length - 1;
    if (lvl <= band.maxLevel || isLast) {
      const span = band.maxLevel - lo;
      const k = span <= 1 ? 1 : Math.min(1, Math.max(0, (lvl - lo - 1) / (span - 1)));
      return {
        spec: band.spec,
        holes: Math.round(band.holes[0] + (band.holes[1] - band.holes[0]) * k),
        floodSeconds: Math.round(band.flood[0] + (band.flood[1] - band.flood[0]) * k),
      };
    }
    lo = band.maxLevel;
  }
  throw new Error('unreachable');
}
