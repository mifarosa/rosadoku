import { TUNE } from './config';
import { levelConfig } from './difficulty';
import { cloneGrid, unitsOf, isUnitFull } from './grid';
import { generatePuzzle } from './puzzle';
import { Rng, shuffle } from './rng';
import { Cell, Grid, Puzzle, UnitKind } from './types';

export type GameStatus = 'playing' | 'won' | 'drowned';
export type BonusKind = 'surge' | 'sonar' | 'tide';

export interface GameState {
  level: number;
  puzzle: Puzzle;
  /** Current board (givens + digits placed so far). */
  cells: Grid;
  selected: Cell | null;
  /** 0 = dry, 100 = drowned. */
  water: number;
  /** 0..100 meter that unlocks bonuses. Always 0 on boards where bonuses are disabled. */
  charge: number;
  chain: number;
  lastGoodAt: number | null;
  lastActionAt: number;
  score: number;
  mistakes: number;
  status: GameStatus;
  /** Digits whose pad key currently places one free cell when tapped. */
  boosts: number[];
  /** Whether each charge mark has already fired (re-arms when the meter falls back). */
  marksFired: boolean[];
  /** True while the player has to pick a digit for the TIDE bonus; the game is paused. */
  tidePending: boolean;
  dangerWarned: boolean;
  chargeEnabled: boolean;
  floodSeconds: number;
}

export type GameEvent =
  | { type: 'placed'; row: number; col: number; digit: number; points: number; chain: number; auto: boolean }
  | { type: 'mistake'; row: number; col: number; digit: number }
  | { type: 'unitCleared'; kind: UnitKind; index: number }
  | { type: 'bonus'; kind: BonusKind; digits: number[] }
  | { type: 'tideReady' }
  | { type: 'dangerWarning' }
  | { type: 'won'; score: number; bonus: number }
  | { type: 'drowned' };

export interface Step {
  state: GameState;
  events: GameEvent[];
}

/** Score multiplier: 1 when the water is full, up to `maxMultiplier` when it is dry. */
export function multiplier(water: number): number {
  const extra = TUNE.maxMultiplier - 1;
  return Math.max(1, 1 + extra * (1 - water / 100));
}

/** How far one correct answer lowers the water on a board with `holes` holes. */
export function waterDropPerAnswer(holes: number): number {
  return Math.max(TUNE.waterMinDrop, 100 / (holes * TUNE.waterDropFactor));
}

export function createGame(level: number, rng: Rng, now = 0): GameState {
  const cfg = levelConfig(level);
  const puzzle = generatePuzzle(cfg.spec, cfg.holes, rng);
  return {
    level,
    puzzle,
    cells: cloneGrid(puzzle.givens),
    selected: null,
    water: 0,
    charge: 0,
    chain: 0,
    lastGoodAt: null,
    lastActionAt: now,
    score: 0,
    mistakes: 0,
    status: 'playing',
    boosts: [],
    marksFired: TUNE.marks.map(() => false),
    tidePending: false,
    dangerWarned: false,
    // The 4x4 levels are a tutorial: they are easy enough that bonuses would always trigger.
    chargeEnabled: cfg.spec.size > 4,
    floodSeconds: cfg.floodSeconds,
  };
}

/** Number of empty cells per digit; index 0 is digit 1. Handy for the number pad. */
export function remainingByDigit(state: GameState): number[] {
  const counts = new Array<number>(state.puzzle.spec.size).fill(0);
  for (const { row, col } of emptyCells(state)) counts[state.puzzle.solution[row][col] - 1]++;
  return counts;
}

export function emptyCells(state: Pick<GameState, 'cells' | 'puzzle'>): Cell[] {
  const out: Cell[] = [];
  const n = state.puzzle.spec.size;
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) if (state.cells[row][col] === 0) out.push({ row, col });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Internal helpers. They mutate a draft copy of the state; the public API below never mutates.
// ---------------------------------------------------------------------------------------------

function draftOf(state: GameState): GameState {
  return {
    ...state,
    cells: cloneGrid(state.cells),
    boosts: state.boosts.slice(),
    marksFired: state.marksFired.slice(),
    selected: state.selected && { ...state.selected },
  };
}

function isActive(state: GameState): boolean {
  return state.status === 'playing' && !state.tidePending;
}

function dropWater(d: GameState, amount: number): void {
  d.water = Math.max(0, d.water - amount);
  if (d.water < TUNE.waterDangerReset) d.dangerWarned = false;
}

/** Raises the water and flags drowning / danger warnings. */
function riseWater(d: GameState, amount: number, events: GameEvent[]): void {
  d.water = Math.min(100, d.water + amount);
  if (d.water >= 100) {
    d.status = 'drowned';
    events.push({ type: 'drowned' });
  } else if (d.water >= TUNE.waterDanger && !d.dangerWarned) {
    d.dangerWarned = true;
    events.push({ type: 'dangerWarning' });
  }
}

function pruneBoosts(d: GameState): void {
  const left = new Set<number>();
  for (const { row, col } of emptyCells(d)) left.add(d.puzzle.solution[row][col]);
  d.boosts = d.boosts.filter((digit) => left.has(digit));
}

/** Picks up to `count` digits that still have empty cells and are not boosted yet. */
function grantBoosts(d: GameState, count: number, rng: Rng): number[] {
  const left = new Set<number>();
  for (const { row, col } of emptyCells(d)) left.add(d.puzzle.solution[row][col]);
  const eligible = shuffle([...left].filter((digit) => !d.boosts.includes(digit)), rng);
  const granted = eligible.slice(0, count);
  d.boosts.push(...granted);
  return granted;
}

function addCharge(d: GameState, delta: number, events: GameEvent[], rng: Rng): void {
  if (!d.chargeEnabled) return;
  d.charge = Math.max(0, Math.min(100, d.charge + delta));
  rearmMarks(d);

  TUNE.marks.forEach((mark, i) => {
    if (d.charge < mark || d.marksFired[i]) return;
    d.marksFired[i] = true;
    if (i === 0) {
      dropWater(d, TUNE.waterSurge);
      const digits = grantBoosts(d, TUNE.surgeFree, rng);
      if (digits.length) events.push({ type: 'bonus', kind: 'surge', digits });
    } else if (i === 1) {
      dropWater(d, TUNE.waterSonar);
      const digits = grantBoosts(d, TUNE.sonarFree, rng);
      if (digits.length) events.push({ type: 'bonus', kind: 'sonar', digits });
    } else if (emptyCells(d).length > 0) {
      d.tidePending = true;
      events.push({ type: 'tideReady' });
    }
  });
}

function rearmMarks(d: GameState): void {
  TUNE.marks.forEach((mark, i) => {
    if (d.charge < mark - TUNE.rearmMargin) d.marksFired[i] = false;
  });
}

/**
 * Writes a correct digit into a cell and applies all consequences: water, score, completed
 * units, charge (manual placements only) and the win check.
 */
function fillCell(
  d: GameState,
  row: number,
  col: number,
  digit: number,
  manual: boolean,
  now: number,
  events: GameEvent[],
  rng: Rng,
): void {
  d.cells[row][col] = digit;

  if (manual) {
    const alive = d.lastGoodAt !== null && now - d.lastGoodAt < TUNE.chainWindowMs;
    d.chain = alive ? d.chain + 1 : 0;
    d.lastGoodAt = now;
    d.lastActionAt = now;
    d.selected = null;
  }

  dropWater(d, waterDropPerAnswer(d.puzzle.holes) + (manual ? d.chain * TUNE.waterChainDrop : 0));

  // Score uses the multiplier after the water drop, so a good answer rewards itself.
  const base = manual ? TUNE.baseScore + d.chain * TUNE.chainScore : TUNE.autoScore;
  let points = Math.round(base * multiplier(d.water));
  const placed: GameEvent = { type: 'placed', row, col, digit, points, chain: d.chain, auto: !manual };
  events.push(placed);

  // Every full unit through this cell was completed by this placement.
  const cleared = unitsOf(d.puzzle.spec, row, col).filter((u) => isUnitFull(d.cells, u));
  for (const unit of cleared) {
    events.push({ type: 'unitCleared', kind: unit.kind, index: unit.index });
    dropWater(d, TUNE.waterClear);
  }
  points += Math.round(TUNE.unitScore * cleared.length * multiplier(d.water));
  placed.points = points;
  d.score += points;

  if (emptyCells(d).length === 0) {
    const bonus = Math.round((100 - d.water) * TUNE.winBonusPerWater);
    d.score += bonus;
    d.status = 'won';
    d.boosts = [];
    d.tidePending = false;
    events.push({ type: 'won', score: d.score, bonus });
    return;
  }

  if (manual) {
    const gain =
      TUNE.chargeGain +
      Math.min(d.chain, TUNE.chargeChainCap) * TUNE.chargeChain +
      cleared.length * TUNE.chargeClear;
    addCharge(d, gain, events, rng);
  }
  pruneBoosts(d);
}

// ---------------------------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------------------------

/** Selects an empty cell (givens and filled cells cannot be selected). */
export function selectCell(state: GameState, row: number, col: number): GameState {
  if (!isActive(state) || state.cells[row][col] !== 0) return state;
  return { ...state, selected: { row, col } };
}

/**
 * Plays a digit from the number pad. A boosted digit places a free cell and needs no selection;
 * otherwise the digit goes into the selected cell and is checked against the solution.
 */
export function placeDigit(state: GameState, digit: number, now: number, rng: Rng): Step {
  if (!isActive(state)) return { state, events: [] };
  if (state.boosts.includes(digit)) return useBoost(state, digit, now, rng);
  if (!state.selected) return { state, events: [] };

  const { row, col } = state.selected;
  if (state.cells[row][col] !== 0) return { state, events: [] };

  const d = draftOf(state);
  const events: GameEvent[] = [];

  if (state.puzzle.solution[row][col] === digit) {
    fillCell(d, row, col, digit, true, now, events, rng);
  } else {
    d.mistakes++;
    d.chain = 0;
    d.lastActionAt = now;
    events.push({ type: 'mistake', row, col, digit });
    if (d.chargeEnabled) {
      d.charge = Math.max(0, d.charge + TUNE.chargeMiss);
      rearmMarks(d);
    }
    riseWater(d, TUNE.waterMiss, events);
  }
  return { state: d, events };
}

/** Spends a free digit: fills the empty cell of that digit that has the most filled peers. */
export function useBoost(state: GameState, digit: number, now: number, rng: Rng): Step {
  if (!isActive(state) || !state.boosts.includes(digit)) return { state, events: [] };

  const spec = state.puzzle.spec;
  const candidates = emptyCells(state).filter(
    (c) => state.puzzle.solution[c.row][c.col] === digit,
  );
  if (candidates.length === 0) return { state, events: [] };

  const filledPeers = (c: Cell) =>
    unitsOf(spec, c.row, c.col)
      .flatMap((u) => u.cells)
      .filter((p) => state.cells[p.row][p.col] !== 0).length;
  const best = candidates.reduce((a, b) => (filledPeers(b) > filledPeers(a) ? b : a));

  const d = draftOf(state);
  const events: GameEvent[] = [];
  d.boosts.splice(d.boosts.indexOf(digit), 1); // each boost is single use
  d.lastActionAt = now;
  fillCell(d, best.row, best.col, digit, false, now, events, rng);
  return { state: d, events };
}

/** Resolves the TIDE bonus: fills every empty cell that holds `digit`. */
export function chooseTide(state: GameState, digit: number, now: number, rng: Rng): Step {
  if (state.status !== 'playing' || !state.tidePending) return { state, events: [] };
  const targets = emptyCells(state).filter((c) => state.puzzle.solution[c.row][c.col] === digit);
  if (targets.length === 0) return { state, events: [] };

  const d = draftOf(state);
  const events: GameEvent[] = [];
  d.tidePending = false;
  d.charge = 0;
  d.marksFired = d.marksFired.map(() => false);
  d.selected = null;
  d.lastActionAt = now;
  events.push({ type: 'bonus', kind: 'tide', digits: [digit] });
  dropWater(d, TUNE.waterTide);
  for (const c of targets) {
    if (d.status !== 'playing') break;
    fillCell(d, c.row, c.col, digit, false, now, events, rng);
  }
  return { state: d, events };
}

/** Declines the TIDE offer. The meter drops a little so the offer does not reappear instantly. */
export function skipTide(state: GameState, now: number): GameState {
  if (state.status !== 'playing' || !state.tidePending) return state;
  const d = draftOf(state);
  d.tidePending = false;
  d.charge = Math.min(d.charge, TUNE.tideSkipCharge);
  d.marksFired[TUNE.marks.length - 1] = false;
  d.lastActionAt = now;
  return d;
}

/**
 * Advances time by `dtMs`: the water rises and an idle charge meter leaks.
 * Time stands still while a TIDE offer is open.
 */
export function tick(state: GameState, now: number, dtMs: number): Step {
  if (!isActive(state) || dtMs <= 0) return { state, events: [] };
  const d = draftOf(state);
  const events: GameEvent[] = [];

  if (d.chargeEnabled && d.charge > 0 && now - d.lastActionAt > TUNE.chargeIdleMs) {
    d.charge = Math.max(0, d.charge - (TUNE.chargeDecayPerSec * dtMs) / 1000);
    rearmMarks(d);
  }
  riseWater(d, (100 * dtMs) / 1000 / d.floodSeconds, events);
  return { state: d, events };
}
