import { describe, expect, it } from "vitest";
import { boardFromRows } from "./board";
import { findAllGroups, findGroup, hasValidGroup, largestGroup } from "./groups";

describe("findGroup", () => {
  const b = boardFromRows([
    "0011",
    "0101",
    "0001",
  ]);
  it("finds a 4-way connected group", () => {
    expect(findGroup(b, 0, 0)).toHaveLength(7); // the 0s on the left and bottom
    expect(findGroup(b, 3, 2)).toHaveLength(4); // the 1s on the right
  });
  it("does not connect diagonally", () => {
    expect(findGroup(b, 1, 1)).toHaveLength(1);
  });
  it("returns nothing for empty or out-of-bounds cells", () => {
    expect(findGroup(boardFromRows(["."]), 0, 0)).toEqual([]);
    expect(findGroup(b, -1, 0)).toEqual([]);
  });
  it("handles a full single-colour board without recursion", () => {
    const big = boardFromRows(Array(40).fill("0".repeat(40)));
    expect(findGroup(big, 0, 0)).toHaveLength(1600);
  });
});

describe("whole-board scans", () => {
  it("lists every group", () => {
    expect(findAllGroups(boardFromRows(["01", "10"]))).toHaveLength(4);
  });
  it("detects whether a move remains", () => {
    expect(hasValidGroup(boardFromRows(["010", "101"]))).toBe(false);
    expect(hasValidGroup(boardFromRows(["000"]))).toBe(true);
  });
  it("finds the largest group for hints", () => {
    expect(largestGroup(boardFromRows(["0011", "0111"]))).toHaveLength(5);
    expect(largestGroup(boardFromRows(["01"]))).toBeNull();
  });
});
