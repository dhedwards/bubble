import { cellOf, cloneBoard, countBubbles, getCell, randomBoard, EMPTY, type Board, type Cell } from "./board";
import { applyGravity, collapseColumns, type FallMove, type SlideMove } from "./gravity";
import { findGroup, hasValidGroup, MIN_GROUP } from "./groups";
import { levelSeed, mulberry32 } from "./rng";
import { comboForPop, endOfLevelPoints, levelConfig, nextCombo, popPoints } from "./scoring";

export type GameStatus = "playing" | "levelComplete" | "gameOver";

export interface Tap {
  col: number;
  row: number;
}

export interface GameState {
  readonly seed: number;
  readonly level: number;
  /** Total score across the whole game. */
  readonly score: number;
  /** Score earned in the current level (compared with the target). */
  readonly levelScore: number;
  readonly target: number;
  /** Multiplier the next pop of 5+ will score at. */
  readonly combo: number;
  readonly colours: number;
  readonly board: Board;
  readonly status: GameStatus;
  /** Every accepted tap this game, in order, for replay and verification. */
  readonly taps: readonly Tap[];
}

/** What happened during one tap, in order, for the renderer and audio. */
export type GameEvent =
  | { type: "rejected"; cells: Cell[] }
  | { type: "pop"; cells: Cell[]; colour: number; points: number; multiplier: number; combo: number }
  | { type: "fall"; moves: FallMove[] }
  | { type: "slide"; moves: SlideMove[] }
  | {
      type: "levelEnd";
      level: number;
      leftover: number;
      bonus: number;
      levelScore: number;
      target: number;
      passed: boolean;
    }
  | { type: "gameOver"; score: number; level: number };

export interface TapResult {
  state: GameState;
  events: GameEvent[];
}

export interface Preview {
  cells: Cell[];
  valid: boolean;
  points: number;
}

/** Start a new game at level 1 from a seed. */
export function newGame(seed: number): GameState {
  return startLevel(seed >>> 0, 1, 0, []);
}

/** Move on from a completed level to the next one. */
export function startNextLevel(state: GameState): GameState {
  if (state.status !== "levelComplete") throw new Error(`Cannot start next level from status "${state.status}"`);
  return startLevel(state.seed, state.level + 1, state.score, state.taps);
}

function startLevel(seed: number, level: number, score: number, taps: readonly Tap[]): GameState {
  const config = levelConfig(level);
  const rng = mulberry32(levelSeed(seed, level));
  // Redraw in the (very unlikely) case the board has no move at all.
  let board = randomBoard(config.cols, config.rows, config.colours, rng);
  while (!hasValidGroup(board)) board = randomBoard(config.cols, config.rows, config.colours, rng);
  return {
    seed,
    level,
    score,
    levelScore: 0,
    target: config.target,
    combo: 1,
    colours: config.colours,
    board,
    status: "playing",
    taps,
  };
}

/** What tapping this cell would do, without changing anything (HUD preview). */
export function preview(state: GameState, col: number, row: number): Preview {
  const group = findGroup(state.board, col, row);
  const valid = state.status === "playing" && group.length >= MIN_GROUP;
  const multiplier = comboForPop(group.length, state.combo);
  return {
    cells: group.map((i) => cellOf(state.board, i)),
    valid,
    points: valid ? popPoints(group.length, multiplier) : 0,
  };
}

/**
 * Apply one tap. Pure: returns a new state plus the events to animate.
 * A tap on an empty cell, a group smaller than 3, or a finished game
 * leaves the state unchanged.
 */
export function tap(state: GameState, col: number, row: number): TapResult {
  if (state.status !== "playing") return { state, events: [] };

  const group = findGroup(state.board, col, row);
  if (group.length === 0) return { state, events: [] };
  if (group.length < MIN_GROUP) {
    return { state, events: [{ type: "rejected", cells: group.map((i) => cellOf(state.board, i)) }] };
  }

  const board = cloneBoard(state.board);
  const colour = getCell(board, col, row);
  const cells = group.map((i) => cellOf(board, i));
  for (const i of group) board.cells[i] = EMPTY;

  const multiplier = comboForPop(group.length, state.combo);
  const points = popPoints(group.length, multiplier);
  const combo = nextCombo(group.length, state.combo);

  const events: GameEvent[] = [{ type: "pop", cells, colour, points, multiplier, combo }];
  const falls = applyGravity(board);
  if (falls.length > 0) events.push({ type: "fall", moves: falls });
  const slides = collapseColumns(board);
  if (slides.length > 0) events.push({ type: "slide", moves: slides });

  let score = state.score + points;
  let levelScore = state.levelScore + points;
  let status: GameStatus = "playing";

  if (!hasValidGroup(board)) {
    const leftover = countBubbles(board);
    const bonus = endOfLevelPoints(state.level, leftover);
    score = Math.max(0, score + bonus);
    levelScore += bonus;
    const passed = levelScore >= state.target;
    status = passed ? "levelComplete" : "gameOver";
    events.push({ type: "levelEnd", level: state.level, leftover, bonus, levelScore, target: state.target, passed });
    if (!passed) events.push({ type: "gameOver", score, level: state.level });
  }

  return {
    state: { ...state, board, score, levelScore, combo, status, taps: [...state.taps, { col, row }] },
    events,
  };
}

/**
 * Rebuild a game from its seed and accepted taps, moving on to the next
 * level whenever one is completed. The leaderboard server uses this to
 * verify a submitted score. Throws if a tap would not be accepted.
 */
export function replay(seed: number, taps: readonly Tap[]): GameState {
  let state = newGame(seed);
  for (const t of taps) {
    if (state.status === "levelComplete") state = startNextLevel(state);
    const before = state;
    state = tap(state, t.col, t.row).state;
    if (state === before) throw new Error(`Invalid tap at (${t.col}, ${t.row}) on level ${before.level}`);
  }
  return state;
}
