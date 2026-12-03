import { describe, expect, it } from "vitest";
import { boardFromRows, newGame, tap, type GameState } from "../engine";
import {
  cellKey,
  DEFAULT_TIMING as T,
  lastKey,
  planEvents,
  popProgress,
  REDUCED_TIMING,
  settle,
  spritePosition,
  spritesForBoard,
  type SpriteMap,
} from "./anim";

function stateWith(rows: string[]): GameState {
  return { ...newGame(1), board: boardFromRows(rows), target: 0 };
}

/** Where every sprite rests, as text rows (top first) like boardToRows. */
function restingRows(map: SpriteMap, cols: number, rows: number): string[] {
  const grid = Array.from({ length: rows }, () => Array(cols).fill("."));
  for (const s of map.values()) {
    const k = lastKey(s);
    grid[rows - 1 - k.row]![k.col] = String(s.colour);
  }
  return grid.map((r) => r.join(""));
}

describe("spritesForBoard", () => {
  it("makes one sprite per bubble, at rest without drop-in", () => {
    const b = boardFromRows(["0.", "12"]);
    const map = spritesForBoard(b, 0, T, false);
    expect(map.size).toBe(3);
    expect(spritePosition(map.get(cellKey(1, 0))!, 0)).toEqual({ col: 1, row: 0 });
  });
  it("drops bubbles in from above the board", () => {
    const b = boardFromRows(["0", "1"]);
    const s = spritesForBoard(b, 1000, T, true).get(cellKey(0, 0))!;
    expect(spritePosition(s, 1000).row).toBe(2);
    expect(spritePosition(s, 1000 + T.drop).row).toBe(0);
  });
});

describe("planEvents", () => {
  it("ends with sprites resting exactly where the engine put the bubbles", () => {
    for (let seed = 1; seed <= 20; seed++) {
      let state = newGame(seed);
      let sprites = spritesForBoard(state.board, 0, T, false);
      // Play the first few valid groups found scanning bottom-left upwards.
      for (let n = 0; n < 8 && state.status === "playing"; n++) {
        let result = null;
        outer: for (let col = 0; col < state.board.cols; col++)
          for (let row = 0; row < state.board.rows; row++) {
            const r = tap(state, col, row);
            if (r.state !== state) { result = r; break outer; }
          }
        if (!result) break;
        settle(sprites);
        sprites = planEvents(sprites, result.events, 0, T).sprites;
        state = result.state;
        const { cols, rows } = state.board;
        const expected = Array.from({ length: rows }, (_, i) =>
          Array.from({ length: cols }, (_, col) => {
            const v = state.board.cells[col * rows + (rows - 1 - i)]!;
            return v < 0 ? "." : String(v);
          }).join(""),
        );
        expect(restingRows(sprites, cols, rows)).toEqual(expected);
      }
    }
  });

  it("runs pop, then fall, then slide in sequence", () => {
    const s = stateWith([
      "011",
      "022",
      "033",
    ]);
    const { events } = tap(s, 0, 0);
    const sprites = spritesForBoard(s.board, 0, T, false);
    const plan = planEvents(sprites, events, 0, T);
    expect(plan.popped).toHaveLength(3);
    expect(plan.endsAt).toBe(T.pop + T.slide); // no fall needed here
    const moved = plan.sprites.get(cellKey(0, 2))!;
    expect(spritePosition(moved, T.pop).col).toBe(1); // still waiting
    expect(spritePosition(moved, T.pop + T.slide).col).toBe(0);
    expect(popProgress(plan.popped[0]!, T.pop / 2, T)).toBeCloseTo(0.5);
  });

  it("finishes instantly with reduced motion", () => {
    const s = stateWith(["1..", "000", "212"]);
    const { events } = tap(s, 0, 1);
    const plan = planEvents(spritesForBoard(s.board, 0, REDUCED_TIMING, false), events, 0, REDUCED_TIMING);
    expect(plan.endsAt).toBe(0);
    expect(spritePosition(plan.sprites.get(cellKey(0, 1))!, 0)).toEqual({ col: 0, row: 1 });
  });
});
