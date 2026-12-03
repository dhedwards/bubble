import { describe, expect, it } from "vitest";
import { boardFromRows, boardToRows, countBubbles, getCell, EMPTY, randomBoard } from "./board";
import { mulberry32 } from "./rng";

describe("board", () => {
  it("round-trips text, with row 0 at the bottom", () => {
    const rows = ["01.", "220"];
    const b = boardFromRows(rows);
    expect(boardToRows(b)).toEqual(rows);
    expect(getCell(b, 0, 0)).toBe(2); // bottom-left
    expect(getCell(b, 2, 1)).toBe(EMPTY); // top-right
    expect(getCell(b, 5, 5)).toBe(EMPTY); // out of bounds
    expect(countBubbles(b)).toBe(5);
  });
  it("random boards are reproducible and use only the given colours", () => {
    const a = randomBoard(10, 12, 4, mulberry32(5));
    const b = randomBoard(10, 12, 4, mulberry32(5));
    expect(a.cells).toEqual(b.cells);
    expect(new Set(a.cells)).toEqual(new Set([0, 1, 2, 3]));
  });
});
