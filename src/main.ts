// Phase 1 placeholder: shows a seeded engine board as text.
// The canvas renderer, input and HUD arrive in phase 2.
import { boardToRows, newGame } from "./engine";

const seed = Number(new URLSearchParams(location.search).get("seed") ?? Date.now()) >>> 0;
const game = newGame(seed);
const app = document.querySelector<HTMLElement>("#app")!;
app.innerHTML = `
  <h1>Bubble</h1>
  <p>Engine preview · seed ${seed} · level ${game.level} · target ${game.target}</p>
  <pre style="font-size:1.25rem;letter-spacing:.35em">${boardToRows(game.board).join("\n")}</pre>
`;
