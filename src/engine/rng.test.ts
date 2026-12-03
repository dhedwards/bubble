import { describe, expect, it } from "vitest";
import { levelSeed, mulberry32, randomInt } from "./rng";

describe("mulberry32", () => {
  it("is deterministic for a seed", () => {
    const a = mulberry32(42), b = mulberry32(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });
  it("differs between seeds", () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
  it("stays in [0, 1)", () => {
    const r = mulberry32(7);
    for (let i = 0; i < 10_000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it("spreads integers roughly evenly", () => {
    const r = mulberry32(99), counts = [0, 0, 0, 0];
    for (let i = 0; i < 40_000; i++) counts[randomInt(r, 4)]!++;
    for (const c of counts) expect(c).toBeGreaterThan(9_000);
  });
});

describe("levelSeed", () => {
  it("gives different seeds per level and is stable", () => {
    expect(levelSeed(123, 1)).not.toBe(levelSeed(123, 2));
    expect(levelSeed(123, 5)).toBe(levelSeed(123, 5));
  });
});
