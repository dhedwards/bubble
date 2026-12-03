# Bubble Game — System Design

16 Oct 2026 · David

This design is for a fully client-side, tap-to-pop bubble puzzle in the same family as [Bubble Trouble by XWUZ](https://xwuz.com/bubble/): a static web app with an optional tiny leaderboard service added later.

## Reference game: what it does

Bubble Trouble is a "tap a group" puzzle (the SameGame family), not a bubble shooter: you tap a cluster of same-coloured adjacent bubbles and it pops if it holds at least 3. The page was readable but its scripts were not, so rows marked *inferred* are standard SameGame behaviour to confirm by playing it.

| Feature | Reference behaviour | Source |
| --- | --- | --- |
| Core action | Tap a group of same-colour adjacent bubbles to pop it | Stated on page |
| Minimum group | 3 bubbles | Stated on page |
| Scoring | Bigger group per tap = more points (non-linear) | Stated on page |
| HUD | Score, Level, Combo counters | Page markup |
| High score | Personal best shown; 2,500 "really good", 4,000 "exceptional" | Stated on page |
| Match counter | "You have played so far N matches" | Stated on page |
| Community high scores | Promised ("check back later"), not live | Stated on page |
| Navigation | Three views: Game, Highscore, About | Page markup |
| Platform | Mobile-first, 320 px fixed width, no zoom, home-screen capable; Safari and Firefox | Viewport meta |
| Gravity and collapse | Bubbles fall down into gaps; empty columns close up | *Inferred* |
| Levels | Clearing the board (or a target) advances a level, adding colours or size | *Inferred* |
| Game over | No group of 3+ left on the board | *Inferred* |
| Combo | Consecutive large pops in a row raise a multiplier | *Inferred* |

## Requirements

The game must match every reference feature above with your own name, art and sound, and run offline in any modern browser.

**Functional**

1. Board of round bubbles in a grid (default 10 columns × 12 rows, 4 colours at level 1).
2. Tap or click a bubble: highlight its connected same-colour group (4-way adjacency); pop it if size ≥ 3.
3. After a pop, bubbles fall down; empty columns slide inward.
4. Score per pop grows with group size; a combo multiplier rewards consecutive pops of 5+.
5. Level ends when no valid group remains. Clear-board bonus; reaching the level target advances, missing it ends the game.
6. HUD: score, level, combo, live "this pop is worth" preview on hover or first tap.
7. Views: Game, High scores, About. Track personal best and matches played.
8. Settings: sound on/off, colour-blind palette (shapes inside bubbles).
9. Optional phase 2: community leaderboard.

**Non-functional**

| Quality | Target |
| --- | --- |
| Frame rate | 60 fps on a mid-range phone during pop and fall animations |
| Input latency | < 50 ms from tap to highlight |
| First load | < 200 KB total, playable in < 1.5 s on 4G |
| Offline | Fully playable offline after first visit (PWA) |
| Screens | 320 px to desktop; portrait first, board scales to fit |
| Accessibility | Keyboard play, colour-blind mode, reduced-motion support |
| Hosting cost | ~£0 for single-player (static hosting free tier) |

**Constraints and assumptions**

- One developer, evenings and weekends; plain TypeScript, no heavy engine.
- Original assets only: the name "Bubble Trouble", its art and text are not reused.
- No accounts in phase 1; scores stay on the device.

## High-level architecture

The game is a static progressive web app; the pure engine sits at the centre and everything else is a thin adapter around it.

```mermaid
flowchart LR
  subgraph Browser["Browser (installable PWA)"]
    UI["Input + UI<br/>Tap, click, keyboard<br/>HUD, Game / Scores / About views"]
    R["Canvas renderer<br/>Sprites, pop/fall/slide tweens<br/>requestAnimationFrame loop"]
    E["Game engine (pure TypeScript, no DOM)<br/>Seeded board, flood fill, gravity, column collapse<br/>Scoring, combo, level targets, game over"]
    S["Storage adapter<br/>localStorage save, versioned<br/>Queues offline score submits"]
    A["Audio<br/>Web Audio pops, pitch by size"]
    UI -- taps --> E
    E -- events --> R
    E -- save --> S
    E -- sounds --> A
  end
  CDN["Static host / CDN<br/>HTML, JS, sounds"] -- load --> Browser
  E -. scores .-> LB["Leaderboard API (phase 2)<br/>Serverless, replays taps<br/>with the same engine"]
  LB -. store .-> DB[("Scores database<br/>SQLite (D1), one table")]
```

Dashed links are phase 2. Because the engine has no DOM dependency, the leaderboard server imports the same module to verify scores by replaying taps.

## Game engine deep dive

The engine is a pure, deterministic state machine: every tap goes in, a new board plus a list of animation events comes out, so rules are unit-testable without a browser.

**Board.** A flat `Int8Array` of `cols × rows` (colour index, -1 = empty), stored column-major so gravity is a per-column compaction. Boards come from a seeded PRNG (mulberry32), which gives replayable games, a "daily board" for free, and server-side score checks later.

**Group finding.** Iterative flood fill (explicit stack, no recursion) from the tapped cell over 4-way neighbours of the same colour. Cost is O(cells) = 120 per tap; trivial.

**Pop, gravity, collapse.**

1. Mark group cells empty and emit `pop` events (cell, colour).
2. Per column, compact non-empty cells to the bottom; emit `fall` events (from → to).
3. Remove empty columns by shifting right-hand columns left (emit `slide`).
4. Scan for any group ≥ 3. None left → end of level.

**Scoring.** A quadratic curve makes big groups worth far more, which is what the reference describes:

```
points = (n - 2)² × 10 × combo
```

So 3 bubbles = 10, 5 = 90, 10 = 640. Combo starts at 1, rises by 1 for each consecutive pop of 5+, and resets on a smaller pop. Clearing the whole board adds 1,000 × level; each leftover bubble costs 20.

**Levels.** Each level must reach a target score (level 1 = 1,000, then +25% per level). Difficulty rises by adding a colour every 2 levels (4 → 6 max) and one row every 3 levels.

**Undo and hints.** One undo per level (keep the previous state; it is tiny) and a hint that pulses the largest available group. Both are optional extras beyond the reference.

These tuning numbers are starting values to adjust through play-testing, not taken from the reference.

## Data model, storage and API

Phase 1 stores everything in the browser's `localStorage` under one versioned key; phase 2 adds a three-endpoint leaderboard.

**Local save (`bubblegame.v1`)**

| Field | Type | Purpose |
| --- | --- | --- |
| `bestScore` | number | Personal high score |
| `topScores` | {score, level, date}[] (10) | Local high-score table |
| `matchesPlayed` | number | "Matches played" counter |
| `settings` | {sound, colourBlind, reducedMotion} | Preferences |
| `inProgress` | {seed, level, score, combo, board} \| null | Resume a game after closing the tab |
| `playerName` | string | Name used for leaderboard submits |

A `version` field plus a small migrate function keeps old saves working when the shape changes.

**Phase 2 leaderboard API (REST, JSON)**

| Method + path | Body / query | Returns |
| --- | --- | --- |
| `POST /api/scores` | {name, seed, moves[], clientScore} | {rank, verified} |
| `GET /api/scores` | ?period=daily\|weekly\|all&limit=50 | [{name, score, level, date}] |
| `GET /api/daily` | — | {seed, date} for today's shared board |

**Anti-cheat by replay.** The client sends the seed and the list of taps, not just a score. The server re-runs the same engine module and records the score it computes, so a faked score is rejected. Add rate limiting per IP (e.g. 10 submits per minute) and a profanity filter on names.

**Server storage.** One table: `scores(id, name, score, level, seed, period_key, created_at)`, indexed on `(period_key, score DESC)`. SQLite on the edge (Cloudflare D1) or a free Postgres tier is enough.

## Scale, reliability, performance

Single-player scales without limit because each player's device does the work; only the leaderboard has load, and it is small.

- **Load estimate.** 10,000 daily players × 3 games = 30,000 submits a day, about 0.35 per second on average and perhaps 5 per second at peak. One serverless function handles that easily.
- **Static delivery.** HTML, JS and audio from a CDN (Cloudflare Pages, Netlify or GitHub Pages). A service worker caches them, so the game keeps working if the host or network is down.
- **Leaderboard failure.** Submits queue in `localStorage` and retry with backoff; the leaderboard view shows "offline" instead of an error. The game never blocks on the network.
- **Rendering.** One `<canvas>` sized to `devicePixelRatio`; bubbles pre-rendered to an offscreen sprite per colour, then blitted. Animations via `requestAnimationFrame` with a fixed tween duration, so slow devices skip frames rather than slowing play.
- **Audio.** Web Audio API with short pop sounds whose pitch rises with group size; unlocked on first tap (mobile browsers require a gesture).
- **Monitoring.** Client errors to a free Sentry tier; leaderboard request count and error rate from the host's dashboard. Alert if submit errors pass 5% in an hour.

## Trade-offs and decisions

Each choice favours a small bundle and one-person maintainability over engine features this game does not need.

| Decision | Chosen | Alternative | Why chosen | Cost of choice |
| --- | --- | --- | --- | --- |
| Rendering | Canvas 2D | DOM/CSS bubbles; WebGL (PixiJS) | 120 sprites is light work; no dependency | Hand-rolled tweens and hit-testing |
| Framework | Vanilla TypeScript + Vite | Phaser; React | Bundle stays < 50 KB; engine stays pure | No scene manager or physics built in |
| Adjacency | 4-way square grid | Hex grid (6-way) | Matches SameGame rules; simpler gravity | Less visual novelty |
| Randomness | Seeded PRNG | `Math.random()` | Replays, daily board, server verification | Must pass the seed everywhere |
| Persistence | `localStorage` | IndexedDB | Save is < 5 KB; sync API is simpler | 5 MB limit (irrelevant here) |
| Leaderboard trust | Server replay of taps | Trust client score | Stops trivial cheating | Engine must be shared client + server |
| Backend | Serverless + SQLite (D1) | Always-on VM | ~£0 at this load, no patching | Vendor lock-in, cold starts |

## Build plan and what to revisit

Four phases reach parity with the reference in roughly five weekends; the leaderboard is a separate, optional step.

```mermaid
flowchart LR
  P1["1. Engine core<br/>about 1 weekend<br/>Board + seeded PRNG<br/>Flood fill, gravity<br/>Scoring unit tests<br/><i>Done: tests pass</i>"]
  P2["2. Playable MVP<br/>about 2 weekends<br/>Canvas + tweens<br/>Tap input, HUD<br/>Levels, game over<br/><i>Done: full game loop</i>"]
  P3["3. Parity + polish<br/>about 2 weekends<br/>Scores view, matches<br/>Sound, settings<br/>PWA offline, a11y<br/><i>Done: feature parity</i>"]
  P4["4. Leaderboard (optional)<br/>about 2 weekends<br/>API + D1 table<br/>Tap replay verify<br/>Daily shared board<br/><i>Done: live top 50</i>"]
  P1 --> P2 --> P3 --> P4
```

**Revisit as it grows**

- **Over ~1,000 leaderboard submits a minute:** move rank queries to a cached top-N list (KV store) refreshed every minute.
- **Cheating beyond replay:** bots can still play perfectly; add per-seed score ceilings or accounts if it matters.
- **New game modes** (timed, endless, hex board): keep rules behind a `Ruleset` interface so the engine stays one module.
- **Richer effects** (particles, many bubbles): switch the renderer to PixiJS/WebGL; the engine is untouched.
- **Accounts and cross-device saves:** only if players ask; it adds auth, privacy and GDPR work.
