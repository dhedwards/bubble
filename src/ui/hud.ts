import type { GameEvent, GameState, Preview } from "../engine";

type LevelEnd = Extract<GameEvent, { type: "levelEnd" }>;

const fmt = new Intl.NumberFormat("en-GB");

/** The DOM around the board: counters, the "this pop is worth" line and the overlays. */
export class Hud {
  private readonly el: Record<string, HTMLElement>;
  private action: () => void = () => {};

  constructor(root: HTMLElement) {
    const q = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
    this.el = {
      score: q("score"),
      level: q("level"),
      combo: q("combo"),
      progress: q("progress"),
      progressText: q("progress-text"),
      worth: q("worth"),
      overlay: q("overlay"),
      overlayTitle: q("overlay-title"),
      overlayBody: q("overlay-body"),
      overlayButton: q("overlay-button"),
      seed: q("seed"),
    };
    this.el.overlayButton!.addEventListener("click", () => this.action());
  }

  onOverlayAction(fn: () => void): void {
    this.action = fn;
  }

  update(s: GameState): void {
    this.el.score!.textContent = fmt.format(s.score);
    this.el.level!.textContent = String(s.level);
    this.el.combo!.textContent = `×${s.combo}`;
    this.el.combo!.parentElement!.classList.toggle("hot", s.combo > 1);
    const pct = Math.max(0, Math.min(100, (s.levelScore / s.target) * 100));
    this.el.progress!.style.width = `${pct}%`;
    this.el.progress!.classList.toggle("done", s.levelScore >= s.target);
    this.el.progressText!.textContent = `${fmt.format(Math.max(0, s.levelScore))} / ${fmt.format(s.target)}`;
    this.setSeed(s.seed);
  }

  setSeed(seed: number): void {
    this.el.seed!.textContent = `Board #${seed}`;
  }

  showWorth(p: Preview | null, s: GameState): void {
    const w = this.el.worth!;
    w.classList.remove("good", "bad");
    if (!p) {
      w.textContent = s.combo > 1 ? `Pop 5+ to keep your ×${s.combo} combo going` : "Pop groups of 3 or more. Bigger groups score more.";
    } else if (!p.valid) {
      w.textContent = `${p.cells.length} bubble${p.cells.length === 1 ? "" : "s"}: need 3 or more`;
      w.classList.add("bad");
    } else {
      w.textContent = `${p.cells.length} bubbles: this pop is worth +${fmt.format(p.points)}`;
      w.classList.add("good");
    }
  }

  showLevelEnd(end: LevelEnd, s: GameState): void {
    const lines: string[] = [];
    lines.push(row("Points from pops", fmt.format(end.levelScore - end.bonus)));
    if (end.leftover === 0) lines.push(row("Board cleared!", `+${fmt.format(end.bonus)}`));
    else lines.push(row(`${end.leftover} bubbles left`, `−${fmt.format(-end.bonus)}`));
    lines.push(row("Level total", `${fmt.format(end.levelScore).replace("-", "−")} of ${fmt.format(end.target)} needed`));
    if (end.passed) {
      this.el.overlayTitle!.textContent = `Level ${end.level} complete`;
      lines.push(row("Total score", fmt.format(s.score), true));
      this.el.overlayButton!.textContent = `Start level ${end.level + 1}`;
    } else {
      this.el.overlayTitle!.textContent = "Game over";
      lines.push(row("Final score", fmt.format(s.score), true));
      this.el.overlayButton!.textContent = "Play again";
    }
    this.el.overlayBody!.innerHTML = lines.join("");
    this.el.overlay!.hidden = false;
    this.el.overlayButton!.focus();
  }

  hideOverlay(): void {
    this.el.overlay!.hidden = true;
  }
}

function row(label: string, value: string, strong = false): string {
  return `<div class="row${strong ? " strong" : ""}"><span>${label}</span><span>${value}</span></div>`;
}
