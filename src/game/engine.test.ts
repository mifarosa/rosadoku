import { describe, expect, it } from 'vitest';
import { TUNE } from './config';
import {
  GameState,
  chooseTide,
  createGame,
  emptyCells,
  multiplier,
  placeDigit,
  remainingByDigit,
  selectCell,
  skipTide,
  tick,
  useBoost,
  waterDropPerAnswer,
} from './engine';
import { createRng } from './rng';

const rng = () => createRng(99);

/** Plays the correct digit into the first empty cell. */
function playCorrect(state: GameState, now: number) {
  const c = emptyCells(state)[0];
  const digit = state.puzzle.solution[c.row][c.col];
  return placeDigit(selectCell(state, c.row, c.col), digit, now, rng());
}

/** Picks an empty cell and a wrong digit for it. */
function wrongMove(state: GameState) {
  const c = emptyCells(state)[0];
  const right = state.puzzle.solution[c.row][c.col];
  const wrong = right === 1 ? 2 : 1;
  return { c, wrong };
}

describe('createGame', () => {
  it('builds a playable level with the configured board', () => {
    const s = createGame(1, createRng(1));
    expect(s.puzzle.spec.size).toBe(4);
    expect(s.status).toBe('playing');
    expect(s.water).toBe(0);
    expect(s.chargeEnabled).toBe(false);
    expect(emptyCells(s)).toHaveLength(s.puzzle.holes);
    expect(createGame(5, createRng(1)).chargeEnabled).toBe(true);
  });
});

describe('selectCell', () => {
  it('only selects empty cells', () => {
    const s = createGame(5, createRng(2));
    const empty = emptyCells(s)[0];
    expect(selectCell(s, empty.row, empty.col).selected).toEqual(empty);
    const filled = s.puzzle.givens.flatMap((row, r) => row.map((v, c) => ({ v, r, c }))).find((x) => x.v)!;
    expect(selectCell(s, filled.r, filled.c).selected).toBeNull();
  });
});

describe('placeDigit', () => {
  it('fills a correct digit, scores with the multiplier and lowers the water', () => {
    let s = createGame(5, createRng(3));
    s = { ...s, water: 50 };
    const { state, events } = playCorrect(s, 1000);
    expect(emptyCells(state)).toHaveLength(s.puzzle.holes - 1);
    expect(state.water).toBeLessThan(50);
    expect(state.score).toBeGreaterThanOrEqual(Math.round(TUNE.baseScore * multiplier(50)));
    expect(events[0]).toMatchObject({ type: 'placed', auto: false });
    expect(state.selected).toBeNull();
    expect(state.charge).toBeGreaterThan(0);
  });

  it('does not mutate the previous state', () => {
    const s = createGame(5, createRng(3));
    const snapshot = JSON.stringify(s);
    playCorrect(s, 1000);
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it('a mistake raises water, resets the chain and drains charge', () => {
    let s = createGame(5, createRng(4));
    s = { ...s, chain: 3, charge: 30 };
    const { c, wrong } = wrongMove(s);
    const { state, events } = placeDigit(selectCell(s, c.row, c.col), wrong, 500, rng());
    expect(events).toEqual([{ type: 'mistake', row: c.row, col: c.col, digit: wrong }]);
    expect(state.water).toBeCloseTo(TUNE.waterMiss);
    expect(state.chain).toBe(0);
    expect(state.charge).toBe(15);
    expect(state.mistakes).toBe(1);
    expect(state.cells[c.row][c.col]).toBe(0);
    expect(state.selected).toEqual(c); // selection stays after a mistake
  });

  it('builds a chain only for answers inside the chain window', () => {
    let s = createGame(5, createRng(5));
    s = playCorrect(s, 1000).state;
    expect(s.chain).toBe(0);
    s = playCorrect(s, 1000 + TUNE.chainWindowMs - 1).state;
    expect(s.chain).toBe(1);
    s = playCorrect(s, 1000 + TUNE.chainWindowMs - 1 + TUNE.chainWindowMs + 1).state;
    expect(s.chain).toBe(0);
  });

  it('does nothing without a selection', () => {
    const s = createGame(5, createRng(6));
    const out = placeDigit(s, 1, 0, rng());
    expect(out.state).toBe(s);
    expect(out.events).toEqual([]);
  });

  it('drowns the player when mistakes fill the water', () => {
    let s = createGame(5, createRng(7));
    s = { ...s, water: 100 - TUNE.waterMiss + 0.1 };
    const { c, wrong } = wrongMove(s);
    const out = placeDigit(selectCell(s, c.row, c.col), wrong, 0, rng());
    expect(out.state.status).toBe('drowned');
    expect(out.events.map((e) => e.type)).toContain('drowned');
    expect(placeDigit(out.state, 1, 1, rng()).events).toEqual([]); // game over
  });

  it('warns once when entering the danger zone', () => {
    let s = createGame(5, createRng(8));
    s = { ...s, water: TUNE.waterDanger - 1 };
    const { c, wrong } = wrongMove(s);
    const first = placeDigit(selectCell(s, c.row, c.col), wrong, 0, rng());
    expect(first.events.map((e) => e.type)).toContain('dangerWarning');
    const second = placeDigit(first.state, wrong, 1, rng());
    expect(second.events.map((e) => e.type)).not.toContain('dangerWarning');
  });
});

describe('level completion', () => {
  it('wins when the last cell is filled and awards a bonus for remaining dryness', () => {
    let s = createGame(1, createRng(9));
    let last = null as ReturnType<typeof playCorrect> | null;
    while (s.status === 'playing') {
      last = playCorrect(s, 10_000 * (emptyCells(s).length + 1));
      s = last.state;
    }
    expect(s.status).toBe('won');
    const won = last!.events.find((e) => e.type === 'won');
    expect(won).toBeTruthy();
    if (won?.type === 'won') {
      expect(won.bonus).toBe(Math.round((100 - s.water) * TUNE.winBonusPerWater));
      expect(won.score).toBe(s.score);
    }
  });

  it('reports cleared units and awards extra points', () => {
    // Fill all but one cell of a row, then play the last one.
    let s = createGame(5, createRng(10));
    const target = emptyCells(s)[0];
    const row = target.row;
    for (let c = 0; c < s.puzzle.spec.size; c++) {
      if (s.cells[row][c] === 0 && c !== target.col) s.cells[row][c] = s.puzzle.solution[row][c];
    }
    const out = placeDigit(
      selectCell(s, target.row, target.col),
      s.puzzle.solution[target.row][target.col],
      0,
      rng(),
    );
    const kinds = out.events.filter((e) => e.type === 'unitCleared');
    expect(kinds.some((e) => e.type === 'unitCleared' && e.kind === 'row' && e.index === row)).toBe(true);
    const placed = out.events.find((e) => e.type === 'placed');
    expect(placed && placed.type === 'placed' && placed.points).toBeGreaterThan(
      Math.round(TUNE.baseScore * multiplier(0)),
    );
  });
});

describe('tick', () => {
  it('raises the water at the configured speed', () => {
    const s = createGame(5, createRng(11));
    const { state } = tick(s, 1000, 1000);
    expect(state.water).toBeCloseTo(100 / s.floodSeconds);
  });

  it('drowns after the flood time has passed', () => {
    let s = createGame(5, createRng(12));
    const events: string[] = [];
    for (let t = 0; t < s.floodSeconds + 2 && s.status === 'playing'; t++) {
      const out = tick(s, t * 1000, 1000);
      s = out.state;
      events.push(...out.events.map((e) => e.type));
    }
    expect(s.status).toBe('drowned');
    expect(events).toContain('dangerWarning');
    expect(events).toContain('drowned');
  });

  it('leaks charge only after the idle delay', () => {
    let s = createGame(5, createRng(13));
    s = { ...s, charge: 30, lastActionAt: 0 };
    expect(tick(s, TUNE.chargeIdleMs - 1, 1000).state.charge).toBe(30);
    expect(tick(s, TUNE.chargeIdleMs + 1, 1000).state.charge).toBeCloseTo(30 - TUNE.chargeDecayPerSec);
  });

  it('is paused during a tide offer and after the game ends', () => {
    const s = createGame(5, createRng(14));
    const paused = { ...s, tidePending: true };
    expect(tick(paused, 0, 1000).state).toBe(paused);
    const over = { ...s, status: 'drowned' as const };
    expect(tick(over, 0, 1000).state).toBe(over);
  });
});

describe('bonuses', () => {
  it('charge never moves on the tutorial boards', () => {
    const s = playCorrect(createGame(1, createRng(15)), 0).state;
    expect(s.charge).toBe(0);
  });

  it('SURGE grants a free digit and drops the water when the first mark is crossed', () => {
    let s = createGame(5, createRng(16));
    s = { ...s, charge: TUNE.marks[0] - 1, water: 40 };
    const out = playCorrect(s, 0);
    const bonus = out.events.find((e) => e.type === 'bonus');
    expect(bonus).toMatchObject({ kind: 'surge' });
    expect(out.state.boosts).toHaveLength(1);
    expect(out.state.marksFired[0]).toBe(true);
  });

  it('a boosted pad key places one cell without a selection and uses up the boost', () => {
    let s = createGame(5, createRng(17));
    s = { ...s, charge: TUNE.marks[0] - 1 };
    s = playCorrect(s, 0).state;
    const digit = s.boosts[0];
    const before = emptyCells(s).length;
    const out = placeDigit({ ...s, selected: null }, digit, 100, rng());
    expect(out.events[0]).toMatchObject({ type: 'placed', digit, auto: true });
    expect(emptyCells(out.state)).toHaveLength(before - 1);
    expect(out.state.boosts).not.toContain(digit);
    expect(out.state.chain).toBe(s.chain); // bonus placements do not touch the chain
  });

  it('useBoost ignores digits that are not boosted', () => {
    const s = createGame(5, createRng(18));
    const out = useBoost(s, 1, 0, rng());
    expect(out.state).toBe(s);
  });

  it('marks re-arm only after the meter falls clearly below them', () => {
    let s = createGame(5, createRng(19));
    s = { ...s, charge: 41, marksFired: [true, false, false] };
    const { c, wrong } = wrongMove(s);
    // -15 drops to 26, below 40 - 5, so the mark re-arms
    const out = placeDigit(selectCell(s, c.row, c.col), wrong, 0, rng());
    expect(out.state.marksFired[0]).toBe(false);
  });

  it('TIDE pauses the game, then fills every empty cell of the chosen digit', () => {
    let s = createGame(5, createRng(20));
    s = { ...s, charge: 99, water: 60 };
    const opened = playCorrect(s, 0);
    expect(opened.events.map((e) => e.type)).toContain('tideReady');
    s = opened.state;
    expect(s.tidePending).toBe(true);
    expect(selectCell(s, 0, 0)).toBe(s); // input blocked

    const counts = remainingByDigit(s);
    const digit = counts.findIndex((n) => n > 0) + 1;
    const out = chooseTide(s, digit, 5, rng());
    expect(out.state.tidePending).toBe(false);
    expect(out.state.charge).toBe(0);
    expect(remainingByDigit(out.state)[digit - 1]).toBe(0);
    expect(out.events[0]).toMatchObject({ type: 'bonus', kind: 'tide', digits: [digit] });
    expect(out.state.water).toBeLessThan(s.water);
  });

  it('chooseTide rejects a digit with no empty cells and skipTide closes the offer', () => {
    let s = createGame(5, createRng(21));
    s = { ...s, charge: 99 };
    s = playCorrect(s, 0).state;
    const full = remainingByDigit(s).findIndex((n) => n === 0) + 1;
    if (full > 0) expect(chooseTide(s, full, 0, rng()).state).toBe(s);

    const skipped = skipTide(s, 10);
    expect(skipped.tidePending).toBe(false);
    expect(skipped.charge).toBe(TUNE.tideSkipCharge);
    expect(skipped.marksFired[2]).toBe(false);
  });
});

describe('helpers', () => {
  it('multiplier runs from max (dry) to 1 (flooded)', () => {
    expect(multiplier(0)).toBe(TUNE.maxMultiplier);
    expect(multiplier(100)).toBe(1);
    expect(multiplier(50)).toBeCloseTo((1 + TUNE.maxMultiplier) / 2);
  });

  it('waterDropPerAnswer never goes below the floor', () => {
    expect(waterDropPerAnswer(1000)).toBe(TUNE.waterMinDrop);
    expect(waterDropPerAnswer(10)).toBeCloseTo(100 / (10 * TUNE.waterDropFactor));
  });
});
