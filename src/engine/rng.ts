/** A random-number source returning floats in [0, 1). */
export type Rng = () => number;

/**
 * mulberry32: a tiny, fast, seeded PRNG. The same seed always yields the
 * same sequence, which makes boards replayable and scores verifiable.
 */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [0, max). */
export function randomInt(rng: Rng, max: number): number {
  return Math.floor(rng() * max);
}

/** Derive an independent seed for one level from the game seed. */
export function levelSeed(gameSeed: number, level: number): number {
  let h = (gameSeed ^ Math.imul(level, 0x9e3779b9)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}
