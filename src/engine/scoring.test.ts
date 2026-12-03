import { describe, expect, it } from "vitest";
import { comboForPop, endOfLevelPoints, levelConfig, levelTarget, nextCombo, popPoints } from "./scoring";

describe("scoring", () => {
  it("follows (n - 2)² × 10 × combo", () => {
    expect(popPoints(3, 1)).toBe(10);
    expect(popPoints(5, 1)).toBe(90);
    expect(popPoints(10, 1)).toBe(640);
    expect(popPoints(5, 3)).toBe(270);
    expect(popPoints(2, 1)).toBe(0);
  });
  it("builds combo on pops of 5+ and resets on smaller ones", () => {
    expect(comboForPop(5, 3)).toBe(3);
    expect(comboForPop(4, 3)).toBe(1);
    expect(nextCombo(5, 1)).toBe(2);
    expect(nextCombo(6, 2)).toBe(3);
    expect(nextCombo(4, 3)).toBe(1);
  });
  it("gives a clear bonus or a leftover penalty", () => {
    expect(endOfLevelPoints(3, 0)).toBe(3000);
    expect(endOfLevelPoints(3, 7)).toBe(-140);
  });
  it("raises the target 25% per level", () => {
    expect(levelTarget(1)).toBe(1000);
    expect(levelTarget(2)).toBe(1250);
    expect(levelTarget(3)).toBe(1563);
  });
  it("adds a colour every 2 levels (max 6) and a row every 3", () => {
    expect(levelConfig(1)).toMatchObject({ cols: 10, rows: 12, colours: 4 });
    expect(levelConfig(2)).toMatchObject({ rows: 12, colours: 4 });
    expect(levelConfig(3)).toMatchObject({ colours: 5 });
    expect(levelConfig(4)).toMatchObject({ rows: 13 });
    expect(levelConfig(5)).toMatchObject({ colours: 6 });
    expect(levelConfig(20)).toMatchObject({ colours: 6, rows: 18 });
  });
});
