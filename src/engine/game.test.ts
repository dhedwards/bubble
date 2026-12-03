import { describe, expect, it } from "vitest";
import { boardFromRows, boardToRows, type Board } from "./board";
import { newGame, preview, replay, startNextLevel, tap, type GameState, type Tap } from "./game";
import { largestGroup } from "./groups";

/** A game state with a hand-made board. */
function withBoard(rows: string[], overrides: Partial<GameState> = {}): GameState {
  return { ...newGame(1), board: boardFromRows(rows), ...overrides };
}

/** Play greedily (always the largest group) until the game stops or a level ends. */
function playLevel(state: GameState): GameState {
  while (state.status === "playing") {
    const g = largestGroup(state.board)!;
    state = tap(state, g[0]!.col, g[0]!.row).state;
  }
  return state;
}

describe("newGame", () => {
  it("is deterministic from the seed", () => {
    expect(newGame(7).board.cells).toEqual(newGame(7).board.cells);
    expect(newGame(7).board.cells).not.toEqual(newGame(8).board.cells);
  });
  it("starts level 1 at 10 × 12 with 4 colours and a valid move", () => {
    const s = newGame(7);
    expect(s).toMatchObject({ level: 1, score: 0, combo: 1, status: "playing", target: 1000, colours: 4 });
    expect(s.board.cols).toBe(10);
    expect(s.board.rows).toBe(12);
    expect(largestGroup(s.board)).not.toBeNull();
  });
});

describe("tap", () => {
  it("pops a group, drops, collapses and scores", () => {
    const s = withBoard([
      "1..",
      "000",
      "212",
    ]);
    const { state, events } = tap(s, 0, 1);
    expect(boardToRows(state.board)).toEqual([
      "...",
      "1..",
      "212",
    ]);
    expect(events.map((e) => e.type)).toEqual(["pop", "fall", "levelEnd", "gameOver"]);
    expect(state.score).toBe(0); // 10 points minus 4 leftovers × 20, floored at 0
    expect(state.taps).toEqual([{ col: 0, row: 1 }]);
  });

  it("rejects groups smaller than 3 without changing state", () => {
    const s = withBoard(["001", "112"]);
    const result = tap(s, 0, 1);
    expect(result.state).toBe(s);
    expect(result.events).toEqual([{ type: "rejected", cells: expect.any(Array) }]);
    expect(tap(s, 2, 0).events[0]).toMatchObject({ type: "rejected" });
  });

  it("ignores taps on empty cells and after the game ends", () => {
    const s = withBoard([".000", "1111"]);
    expect(tap(s, 0, 1)).toEqual({ state: s, events: [] });
    const over = { ...s, status: "gameOver" as const };
    expect(tap(over, 1, 0)).toEqual({ state: over, events: [] });
  });

  it("does not mutate the previous state", () => {
    const s = withBoard(["000", "111"]);
    const before = s.board.cells.slice();
    tap(s, 0, 0);
    expect(s.board.cells).toEqual(before);
  });

  it("slides columns in after a column empties", () => {
    const s = withBoard([
      "011",
      "011",
      "022",
    ]);
    const { state, events } = tap(s, 0, 0);
    expect(boardToRows(state.board)).toEqual(["11.", "11.", "22."]);
    expect(events.find((e) => e.type === "slide")).toEqual({
      type: "slide",
      moves: [{ fromCol: 1, toCol: 0 }, { fromCol: 2, toCol: 1 }],
    });
  });

  it("builds the combo on consecutive pops of 5+ and resets it on a smaller pop", () => {
    // Bottom row of 5 zeros, then 5 ones, then a 3-group of twos, then filler.
    let s = withBoard([
      "33333",
      "44444",
      "222..",
      "11111",
      "00000",
    ], { target: 0 });
    let r = tap(s, 0, 0); // five 0s at ×1
    expect(r.events[0]).toMatchObject({ points: 90, multiplier: 1, combo: 2 });
    r = tap(r.state, 0, 0); // five 1s at ×2
    expect(r.events[0]).toMatchObject({ points: 180, multiplier: 2, combo: 3 });
    r = tap(r.state, 0, 0); // three 2s at ×1, combo resets
    expect(r.events[0]).toMatchObject({ points: 10, multiplier: 1, combo: 1 });
    s = r.state;
    expect(s.combo).toBe(1);
  });

  it("awards the clear-board bonus and completes the level", () => {
    const s = withBoard(["000"], { level: 2, target: 1250 });
    const { state, events } = tap(s, 0, 0);
    expect(events.at(-1)).toMatchObject({ type: "levelEnd", leftover: 0, bonus: 2000, passed: true });
    expect(state.status).toBe("levelComplete");
    expect(state.score).toBe(2010);
  });

  it("ends the game when the level target is missed", () => {
    const s = withBoard(["0001"], { target: 1000 });
    const { state, events } = tap(s, 0, 0);
    expect(events.map((e) => e.type)).toContain("gameOver");
    expect(state.status).toBe("gameOver");
  });
});

describe("preview", () => {
  it("shows the group and what it would score", () => {
    const s = withBoard(["00000", "11222"], { combo: 3 });
    expect(preview(s, 0, 1)).toMatchObject({ valid: true, points: 270 });
    expect(preview(s, 0, 0)).toMatchObject({ valid: false, points: 0 });
    expect(preview(s, 0, 0).cells).toHaveLength(2);
  });
});

describe("startNextLevel", () => {
  it("only works from a completed level, keeping score and taps", () => {
    const done = tap(withBoard(["000"]), 0, 0).state;
    const next = startNextLevel(done);
    expect(next).toMatchObject({ level: 2, score: done.score, levelScore: 0, combo: 1, status: "playing", target: 1250 });
    expect(next.taps).toEqual(done.taps);
    expect(() => startNextLevel(newGame(1))).toThrow();
  });
});

describe("full games", () => {
  it("always ends, and replaying the taps reproduces the result exactly", () => {
    for (let seed = 1; seed <= 50; seed++) {
      let s = newGame(seed);
      for (let guard = 0; guard < 20 && s.status !== "gameOver"; guard++) {
        if (s.status === "levelComplete") s = startNextLevel(s);
        s = playLevel(s);
      }
      const replayed = replay(seed, s.taps);
      expect(replayed.score).toBe(s.score);
      expect(replayed.level).toBe(s.level);
      expect(replayed.status).toBe(s.status);
      expect(replayed.board.cells).toEqual(s.board.cells);
    }
  });

  it("rejects a replay containing an invalid tap", () => {
    const board: Board = newGame(3).board;
    // Find a singleton cell to tap, which the engine must refuse.
    let bad: Tap | null = null;
    for (let col = 0; col < board.cols && !bad; col++)
      for (let row = 0; row < board.rows && !bad; row++)
        if (preview(newGame(3), col, row).cells.length < 3) bad = { col, row };
    expect(() => replay(3, [bad!])).toThrow(/Invalid tap/);
  });
});
