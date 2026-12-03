import { describe, expect, it } from "vitest";
import { boardFromRows, boardToRows } from "./board";
import { applyGravity, collapseColumns } from "./gravity";

describe("applyGravity", () => {
  it("drops bubbles into gaps and reports each move", () => {
    const b = boardFromRows([
      "1.",
      ".2",
      "0.",
      "..",
    ]);
    const moves = applyGravity(b);
    expect(boardToRows(b)).toEqual([
      "..",
      "..",
      "1.",
      "02",
    ]);
    expect(moves).toEqual([
      { col: 0, fromRow: 1, toRow: 0, colour: 0 },
      { col: 0, fromRow: 3, toRow: 1, colour: 1 },
      { col: 1, fromRow: 2, toRow: 0, colour: 2 },
    ]);
  });
  it("does nothing on a settled board", () => {
    expect(applyGravity(boardFromRows(["..", "01"]))).toEqual([]);
  });
});

describe("collapseColumns", () => {
  it("slides columns left over empty ones", () => {
    const b = boardFromRows([
      "..2.3",
      "1.2.3",
    ]);
    const moves = collapseColumns(b);
    expect(boardToRows(b)).toEqual([
      ".23..",
      "123..",
    ]);
    expect(moves).toEqual([
      { fromCol: 2, toCol: 1 },
      { fromCol: 4, toCol: 2 },
    ]);
  });
});
