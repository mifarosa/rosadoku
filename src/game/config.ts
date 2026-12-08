/** All balance values live here so the game can be tuned without touching the engine. */
export const TUNE = {
  // --- charge meter (unlocks bonuses) ---
  chargeGain: 4, // per correct manual placement
  chargeChain: 2, // extra per chain step
  chargeChainCap: 4, // chain steps that count toward charge
  chargeClear: 5, // per completed row / column / box
  chargeMiss: -15, // on a mistake
  chargeIdleMs: 3500, // idle time before the meter starts leaking
  chargeDecayPerSec: 1.5,
  marks: [40, 70, 100] as const, // SURGE / SONAR / TIDE thresholds
  rearmMargin: 5, // meter must fall this far below a mark before it can fire again
  tideSkipCharge: 85, // meter value after skipping a tide offer

  // --- water level (0 = dry, 100 = drowned) ---
  waterMiss: 6.5,
  waterSurge: 9,
  waterSonar: 13,
  waterTide: 16,
  waterClear: 4.5,
  waterDanger: 70, // warning threshold
  waterDangerReset: 66,
  waterChainDrop: 0.8, // extra drop per chain step
  waterMinDrop: 1.1,
  waterDropFactor: 1.6, // drop per correct = max(min, 100 / (holes * factor))

  // --- scoring ---
  chainWindowMs: 2600, // max gap between correct answers to keep a chain alive
  baseScore: 100,
  chainScore: 40,
  autoScore: 50, // placements made by bonuses
  unitScore: 150, // per completed row / column / box
  winBonusPerWater: 5, // bonus per remaining water point on level clear
  maxMultiplier: 3, // score multiplier at water 0 (1 at water 100)

  // --- free digits granted by bonuses ---
  surgeFree: 1,
  sonarFree: 2,
} as const;
