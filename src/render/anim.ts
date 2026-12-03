import { EMPTY, getCell, type Board, type GameEvent } from "../engine";

/**
 * Animation planning, kept free of canvas code so it can be unit-tested.
 * Each on-screen bubble is a Sprite with keyframes in cell coordinates
 * (fractional col/row, row 0 at the bottom); the renderer just samples them.
 */

export interface Timing {
  pop: number;
  fall: number;
  slide: number;
  /** Level-start drop-in duration and per-column stagger. */
  drop: number;
  dropStagger: number;
}

export const DEFAULT_TIMING: Timing = { pop: 140, fall: 200, slide: 180, drop: 420, dropStagger: 22 };
export const REDUCED_TIMING: Timing = { pop: 0, fall: 0, slide: 0, drop: 0, dropStagger: 0 };

export interface Key {
  t: number;
  col: number;
  row: number;
}

export interface Sprite {
  id: number;
  colour: number;
  /** Keyframes in time order; the last one is where the bubble rests. */
  keys: Key[];
  /** Set when the bubble is popping: the time the pop started. */
  popAt?: number;
}

/** Sprites keyed by their resting cell. */
export type SpriteMap = Map<number, Sprite>;

export function cellKey(col: number, row: number): number {
  return col * 256 + row;
}

let nextId = 1;

/** Sprites for a fresh board; with drop-in they fall from above, column by column. */
export function spritesForBoard(board: Board, now: number, timing: Timing, dropIn: boolean): SpriteMap {
  const map: SpriteMap = new Map();
  for (let col = 0; col < board.cols; col++) {
    for (let row = 0; row < board.rows; row++) {
      const colour = getCell(board, col, row);
      if (colour === EMPTY) continue;
      const end: Key = { t: now, col, row };
      const keys: Key[] = [end];
      if (dropIn && timing.drop > 0) {
        const start = now + col * timing.dropStagger;
        keys.splice(0, 1, { t: start, col, row: row + board.rows }, { t: start + timing.drop, col, row });
      }
      map.set(cellKey(col, row), { id: nextId++, colour, keys });
    }
  }
  return map;
}

export function lastKey(sprite: Sprite): Key {
  return sprite.keys[sprite.keys.length - 1]!;
}

const easeOutCubic = (p: number) => 1 - (1 - p) ** 3;

/** Where a sprite is at a moment in time. */
export function spritePosition(sprite: Sprite, now: number): { col: number; row: number } {
  const keys = sprite.keys;
  const last = lastKey(sprite);
  if (now >= last.t) return { col: last.col, row: last.row };
  const first = keys[0]!;
  if (now <= first.t) return { col: first.col, row: first.row };
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i]!;
    if (now < b.t) {
      const a = keys[i - 1]!;
      const span = b.t - a.t;
      const e = span > 0 ? easeOutCubic((now - a.t) / span) : 1;
      return { col: a.col + (b.col - a.col) * e, row: a.row + (b.row - a.row) * e };
    }
  }
  return { col: last.col, row: last.row };
}

/** 0 → 1 over the pop animation (1 when finished or not popping). */
export function popProgress(sprite: Sprite, now: number, timing: Timing): number {
  if (sprite.popAt === undefined) return 0;
  if (timing.pop <= 0) return 1;
  return Math.min(1, Math.max(0, (now - sprite.popAt) / timing.pop));
}

/** Jump every sprite to where it will rest (used when a new tap arrives mid-animation). */
export function settle(sprites: SpriteMap): void {
  for (const s of sprites.values()) {
    const end = lastKey(s);
    s.keys = [{ t: 0, col: end.col, row: end.row }];
  }
}

function addMove(sprite: Sprite, t0: number, t1: number, col: number, row: number): void {
  const from = lastKey(sprite);
  sprite.keys.push({ t: t0, col: from.col, row: from.row }, { t: t1, col, row });
}

export interface Plan {
  sprites: SpriteMap;
  popped: Sprite[];
  /** When the last animation finishes. */
  endsAt: number;
}

/**
 * Turn one tap's engine events into sprite animations: pop, then fall,
 * then slide, one after the other. Sprites should be settled first.
 */
export function planEvents(sprites: SpriteMap, events: readonly GameEvent[], now: number, timing: Timing): Plan {
  let map: SpriteMap = new Map(sprites);
  const popped: Sprite[] = [];
  let t = now;

  for (const event of events) {
    if (event.type === "pop") {
      for (const { col, row } of event.cells) {
        const s = map.get(cellKey(col, row));
        if (!s) continue;
        map.delete(cellKey(col, row));
        s.popAt = t;
        popped.push(s);
      }
      t += timing.pop;
    } else if (event.type === "fall") {
      const moving = event.moves.map((m) => ({ m, s: map.get(cellKey(m.col, m.fromRow)) }));
      for (const { m } of moving) map.delete(cellKey(m.col, m.fromRow));
      for (const { m, s } of moving) {
        if (!s) continue;
        addMove(s, t, t + timing.fall, m.col, m.toRow);
        map.set(cellKey(m.col, m.toRow), s);
      }
      t += timing.fall;
    } else if (event.type === "slide") {
      const next: SpriteMap = new Map();
      const shift = new Map(event.moves.map((m) => [m.fromCol, m.toCol]));
      for (const s of map.values()) {
        const end = lastKey(s);
        const toCol = shift.get(end.col);
        if (toCol !== undefined) addMove(s, t, t + timing.slide, toCol, end.row);
        const rest = lastKey(s);
        next.set(cellKey(rest.col, rest.row), s);
      }
      map = next;
      t += timing.slide;
    }
  }
  return { sprites: map, popped, endsAt: t };
}
