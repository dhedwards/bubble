import {
  newGame,
  preview,
  startNextLevel,
  tap,
  type Cell,
  type GameEvent,
  type GameState,
} from "../engine";
import { DEFAULT_TIMING, REDUCED_TIMING } from "../render/anim";
import { Renderer } from "../render/renderer";
import { Hud } from "./hud";

const OVERLAY_DELAY_MS = 250;

/** Wires the pure engine to the renderer, the HUD and the player's input. */
export class App {
  private state: GameState;
  private readonly renderer: Renderer;
  private readonly hud: Hud;
  private pressed: Cell | null = null;
  private cursor: Cell | null = null;
  private overlayTimer = 0;

  constructor(root: HTMLElement, seed: number) {
    const canvas = root.querySelector<HTMLCanvasElement>("#board")!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.renderer = new Renderer(canvas, motion.matches ? REDUCED_TIMING : DEFAULT_TIMING);
    motion.addEventListener("change", () => this.renderer.setTiming(motion.matches ? REDUCED_TIMING : DEFAULT_TIMING));
    this.hud = new Hud(root);
    this.state = newGame(seed);

    this.bindPointer(canvas);
    this.bindKeyboard(canvas);
    new ResizeObserver(() => this.renderer.resize()).observe(canvas.parentElement!);
    root.querySelector("#new-game")!.addEventListener("click", () => this.restart(randomSeed()));
    this.hud.onOverlayAction(() => this.continueAfterLevel());

    this.renderer.setBoard(this.state.board);
    this.hud.update(this.state);
    this.hud.showWorth(null, this.state);
  }

  /** Current state, exposed for debugging and tests. */
  get game(): GameState {
    return this.state;
  }

  private restart(seed: number): void {
    clearTimeout(this.overlayTimer);
    this.state = newGame(seed);
    this.hud.hideOverlay();
    this.renderer.setBoard(this.state.board);
    this.hud.update(this.state);
    this.hud.showWorth(null, this.state);
  }

  private continueAfterLevel(): void {
    if (this.state.status === "levelComplete") {
      this.state = startNextLevel(this.state);
      this.hud.hideOverlay();
      this.renderer.setBoard(this.state.board);
      this.hud.update(this.state);
      this.hud.showWorth(null, this.state);
    } else if (this.state.status === "gameOver") {
      this.restart(randomSeed());
    }
  }

  private showPreview(cell: Cell | null): void {
    if (!cell || this.state.status !== "playing") {
      this.renderer.setHighlight([]);
      this.hud.showWorth(null, this.state);
      return;
    }
    const p = preview(this.state, cell.col, cell.row);
    this.renderer.setHighlight(p.valid ? p.cells : []);
    this.hud.showWorth(p.cells.length > 0 ? p : null, this.state);
  }

  private pop(cell: Cell): void {
    const result = tap(this.state, cell.col, cell.row);
    if (result.events.length === 0) return;
    this.state = result.state;
    const endsAt = this.renderer.play(result.events);
    this.hud.update(this.state);
    this.hud.showWorth(null, this.state);
    this.handleLevelEnd(result.events, endsAt);
  }

  private handleLevelEnd(events: readonly GameEvent[], endsAt: number): void {
    const end = events.find((e) => e.type === "levelEnd");
    if (!end || end.type !== "levelEnd") return;
    const delay = Math.max(0, endsAt - performance.now()) + OVERLAY_DELAY_MS;
    this.overlayTimer = window.setTimeout(() => this.hud.showLevelEnd(end, this.state), delay);
  }

  private bindPointer(canvas: HTMLCanvasElement): void {
    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.pressed = this.renderer.cellAt(e.clientX, e.clientY);
      this.setCursor(null);
      this.showPreview(this.pressed);
    });
    canvas.addEventListener("pointermove", (e) => {
      // Mouse: preview on hover. Touch/pen: follow the finger while pressed.
      if (e.pointerType !== "mouse" && !this.pressed) return;
      this.showPreview(this.renderer.cellAt(e.clientX, e.clientY));
    });
    canvas.addEventListener("pointerup", (e) => {
      const cell = this.renderer.cellAt(e.clientX, e.clientY);
      this.pressed = null;
      if (cell) this.pop(cell);
      if (e.pointerType === "mouse") this.showPreview(cell);
      else this.showPreview(null);
    });
    canvas.addEventListener("pointercancel", () => {
      this.pressed = null;
      this.showPreview(null);
    });
    canvas.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") this.showPreview(null);
    });
  }

  private bindKeyboard(canvas: HTMLCanvasElement): void {
    canvas.addEventListener("keydown", (e) => {
      const { cols, rows } = this.state.board;
      const c = this.cursor ?? { col: 0, row: 0 };
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, 1],
        ArrowDown: [0, -1],
      };
      const d = moves[e.key];
      if (d) {
        e.preventDefault();
        const next = this.cursor
          ? { col: clamp(c.col + d[0], 0, cols - 1), row: clamp(c.row + d[1], 0, rows - 1) }
          : c;
        this.setCursor(next);
        this.showPreview(next);
      } else if ((e.key === "Enter" || e.key === " ") && this.cursor) {
        e.preventDefault();
        this.pop(this.cursor);
        this.showPreview(this.cursor);
      }
    });
    canvas.addEventListener("blur", () => {
      this.setCursor(null);
      this.showPreview(null);
    });
  }

  private setCursor(cell: Cell | null): void {
    this.cursor = cell;
    this.renderer.setCursor(cell);
  }
}

export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]!;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
