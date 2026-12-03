/**
 * Scoring and level tuning. These are starting values from the design doc,
 * meant to be adjusted through play-testing.
 */

/** A pop this size or larger keeps the combo going. */
export const COMBO_MIN_GROUP = 5;
export const CLEAR_BONUS_PER_LEVEL = 1000;
export const LEFTOVER_PENALTY = 20;
export const BASE_TARGET = 1000;
export const TARGET_GROWTH = 1.25;
export const BASE_COLS = 10;
export const BASE_ROWS = 12;
export const BASE_COLOURS = 4;
export const MAX_COLOURS = 6;

/** points = (n - 2)² × 10 × combo */
export function popPoints(groupSize: number, combo: number): number {
  if (groupSize < 3) return 0;
  return (groupSize - 2) ** 2 * 10 * combo;
}

/**
 * The multiplier applied to a pop of this size, given the current combo.
 * A pop of 5+ scores at the current combo; a smaller pop scores at ×1.
 */
export function comboForPop(groupSize: number, combo: number): number {
  return groupSize >= COMBO_MIN_GROUP ? combo : 1;
}

/** Combo after a pop: +1 for a pop of 5+, back to 1 otherwise. */
export function nextCombo(groupSize: number, combo: number): number {
  return groupSize >= COMBO_MIN_GROUP ? combo + 1 : 1;
}

/** End-of-level adjustment: clear-board bonus, or a penalty per leftover bubble. */
export function endOfLevelPoints(level: number, leftover: number): number {
  return leftover === 0 ? CLEAR_BONUS_PER_LEVEL * level : -LEFTOVER_PENALTY * leftover;
}

/** Points needed within a level to advance: 1,000, then +25% per level. */
export function levelTarget(level: number): number {
  return Math.round(BASE_TARGET * TARGET_GROWTH ** (level - 1));
}

export interface LevelConfig {
  cols: number;
  rows: number;
  colours: number;
  target: number;
}

/** One extra colour every 2 levels (4 → 6 max) and one extra row every 3 levels. */
export function levelConfig(level: number): LevelConfig {
  return {
    cols: BASE_COLS,
    rows: BASE_ROWS + Math.floor((level - 1) / 3),
    colours: Math.min(MAX_COLOURS, BASE_COLOURS + Math.floor((level - 1) / 2)),
    target: levelTarget(level),
  };
}
