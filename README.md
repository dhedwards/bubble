# Bubble

A tap-to-pop bubble puzzle in the SameGame family: tap a group of 3 or more
same-coloured bubbles to pop it. It's a static web app written in plain
TypeScript with no game engine. See [docs/PRD.md](docs/PRD.md) for the full design.

## Status

| Phase | Scope | State |
| --- | --- | --- |
| 1. Engine core | Seeded board, flood fill, gravity, column collapse, scoring, levels, replay | Done |
| 2. Playable MVP | Canvas renderer, tweens, tap input, HUD | Next |
| 3. Parity and polish | Scores view, sound, settings, PWA, accessibility | Planned |
| 4. Leaderboard | API, D1, verification by replay, daily board | Optional |

## Commands

```bash
npm install
npm test          # engine unit tests (Vitest)
npm run typecheck
npm run dev       # local dev server
npm run build     # production build into dist/
```

## Engine (`src/engine`)

Pure and deterministic, with no DOM access: a tap goes in, and a new state plus a
list of animation events comes out.

| File | Does |
| --- | --- |
| `rng.ts` | mulberry32 seeded PRNG; per-level seeds |
| `board.ts` | Column-major `Int8Array` board (row 0 = bottom); text helpers for tests |
| `groups.ts` | Iterative 4-way flood fill, valid-move scan, largest group (hints) |
| `gravity.ts` | Drop bubbles into gaps, close empty columns; returns fall/slide moves |
| `scoring.ts` | `(n − 2)² × 10 × combo`, combo rules, clear bonus, level targets and difficulty |
| `game.ts` | `newGame`, `tap`, `preview`, `startNextLevel`, `replay` |

```ts
import { newGame, tap, startNextLevel } from "./engine";

let state = newGame(1234);
const { state: next, events } = tap(state, col, row);
// events: pop → fall → slide → levelEnd → gameOver (as they apply)
```

### Rule interpretations

The PRD leaves some details open. These are the choices made, all easy to change in `scoring.ts` / `game.ts`:

- **Combo:** a pop of 5+ scores at the current multiplier and then raises it by 1. A smaller pop scores ×1 and resets it to 1.
- **Level target** is compared with the points earned in that level, including the end-of-level bonus or penalty.
- **Total score** never drops below 0 after a leftover penalty.
- A new board with no valid move is redrawn (from the same seeded stream, so it stays deterministic).
- `replay(seed, taps)` moves on to the next level automatically; the leaderboard will use it to verify scores.
