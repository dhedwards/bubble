import { describe, expect, it } from "vitest";
import { cellAtPoint, cellCentre, computeLayout } from "./layout";

describe("computeLayout", () => {
  it("fits square cells to the tighter dimension and centres the board", () => {
    const l = computeLayout(320, 480, 10, 12);
    expect(l.cell).toBe(31); // (320 - 8) / 10 = 31.2 → 31
    expect(l.width).toBe(310);
    expect(l.x).toBe(5);
    expect(l.y).toBe(Math.floor((480 - 372) / 2));
  });
  it("is limited by height on wide screens", () => {
    const l = computeLayout(1200, 400, 10, 12);
    expect(l.cell).toBe(32); // (400 - 8) / 12 = 32.6 → 32
  });
});

describe("hit-testing", () => {
  const l = computeLayout(108, 128, 10, 12, 4); // cell = 10, x = 4, y = 4
  it("maps points to cells with row 0 at the bottom", () => {
    expect(l.cell).toBe(10);
    expect(cellAtPoint(l, 5, 5)).toEqual({ col: 0, row: 11 }); // top-left
    expect(cellAtPoint(l, 103, 123)).toEqual({ col: 9, row: 0 }); // bottom-right
  });
  it("returns null off the board", () => {
    expect(cellAtPoint(l, 1, 50)).toBeNull();
    expect(cellAtPoint(l, 50, 125)).toBeNull();
  });
  it("round-trips with cellCentre", () => {
    const c = cellCentre(l, 3, 7);
    expect(cellAtPoint(l, c.x, c.y)).toEqual({ col: 3, row: 7 });
  });
});
