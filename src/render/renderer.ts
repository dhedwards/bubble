import type { Board, Cell, GameEvent } from "../engine";
import {
  cellKey,
  planEvents,
  popProgress,
  settle,
  spritePosition,
  spritesForBoard,
  type Sprite,
  type SpriteMap,
  type Timing,
} from "./anim";
import { cellAtPoint, cellCentre, computeLayout, type Layout } from "./layout";
import { BOARD_BACKGROUND, BOARD_GRID, BUBBLE_COLOURS, CURSOR_RING, HIGHLIGHT_RING } from "./palette";
import { bubbleSprite } from "./sprites";

interface FloatText {
  text: string;
  x: number;
  y: number;
  at: number;
}

const FLOAT_MS = 800;
const SHAKE_MS = 220;
const BUBBLE_FILL = 0.9;

/**
 * Canvas renderer. Owns sprites and draws them; knows nothing about rules.
 * Draws only while something is moving, then stops the frame loop.
 */
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private layout: Layout = computeLayout(1, 1, 1, 1);
  private cols = 1;
  private rows = 1;
  private sprites: SpriteMap = new Map();
  private popping: Sprite[] = [];
  private floats: FloatText[] = [];
  private highlight = new Set<number>();
  private cursor: Cell | null = null;
  private shake: { keys: Set<number>; at: number } | null = null;
  private busyUntil = 0;
  private frame = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private timing: Timing) {
    this.ctx = canvas.getContext("2d")!;
  }

  setTiming(timing: Timing): void {
    this.timing = timing;
  }

  /** Show a new board (start of a level), optionally dropping bubbles in. */
  setBoard(board: Board, dropIn = true): void {
    this.cols = board.cols;
    this.rows = board.rows;
    const now = performance.now();
    this.sprites = spritesForBoard(board, now, this.timing, dropIn);
    this.popping = [];
    this.floats = [];
    this.highlight.clear();
    this.busyUntil = now + (dropIn ? this.timing.drop + this.cols * this.timing.dropStagger : 0);
    this.resize();
  }

  /** Match the canvas to its container and the device pixel ratio. */
  resize(): void {
    const parent = this.canvas.parentElement!;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout = computeLayout(w, h, this.cols, this.rows);
    this.requestDraw();
  }

  /** The board cell under a pointer, from client coordinates. */
  cellAt(clientX: number, clientY: number): Cell | null {
    const rect = this.canvas.getBoundingClientRect();
    return cellAtPoint(this.layout, clientX - rect.left, clientY - rect.top);
  }

  /** Animate the events from one tap. Returns when the animation ends (ms timestamp). */
  play(events: readonly GameEvent[]): number {
    const now = performance.now();
    settle(this.sprites);
    this.popping = [];
    for (const e of events) {
      if (e.type === "rejected") {
        this.shake = { keys: new Set(e.cells.map((c) => cellKey(c.col, c.row))), at: now };
      } else if (e.type === "pop") {
        const mid = e.cells.reduce((a, c) => ({ col: a.col + c.col / e.cells.length, row: a.row + c.row / e.cells.length }), { col: 0, row: 0 });
        const p = cellCentre(this.layout, mid.col, mid.row);
        const text = e.multiplier > 1 ? `+${e.points}  ×${e.multiplier}` : `+${e.points}`;
        this.floats.push({ text, x: p.x, y: p.y, at: now });
      }
    }
    const plan = planEvents(this.sprites, events, now, this.timing);
    this.sprites = plan.sprites;
    this.popping = plan.popped;
    this.highlight.clear();
    this.busyUntil = Math.max(plan.endsAt, this.shake ? now + SHAKE_MS : 0);
    this.requestDraw();
    return plan.endsAt;
  }

  setHighlight(cells: readonly Cell[]): void {
    this.highlight = new Set(cells.map((c) => cellKey(c.col, c.row)));
    this.requestDraw();
  }

  setCursor(cell: Cell | null): void {
    this.cursor = cell;
    this.requestDraw();
  }

  requestDraw(): void {
    if (!this.frame) this.frame = requestAnimationFrame((t) => this.draw(t));
  }

  private draw(now: number): void {
    this.frame = 0;
    const { ctx, layout } = this;
    const { cell } = layout;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Board background.
    ctx.fillStyle = BOARD_BACKGROUND;
    roundRect(ctx, layout.x - 4, layout.y - 4, layout.width + 8, layout.height + 8, 12);
    ctx.fill();
    ctx.fillStyle = BOARD_GRID;
    for (let c = 0; c < layout.cols; c += 2) ctx.fillRect(layout.x + c * cell, layout.y, cell, layout.height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(layout.x, layout.y, layout.width, layout.height);
    ctx.clip();

    const shaking = this.shake && now - this.shake.at < SHAKE_MS ? this.shake : null;
    for (const s of this.sprites.values()) {
      const pos = spritePosition(s, now);
      const key = cellKey(Math.round(pos.col), Math.round(pos.row));
      const lit = this.highlight.has(key);
      let dx = 0;
      if (shaking?.keys.has(key)) dx = Math.sin((now - shaking.at) / 18) * cell * 0.08;
      this.drawBubble(s.colour, pos.col, pos.row, lit ? 1.06 : 1, 1, dx);
      if (lit) this.drawRing(pos.col, pos.row, HIGHLIGHT_RING, 0.5);
    }
    for (const s of this.popping) {
      const p = popProgress(s, now, this.timing);
      if (p >= 1) continue;
      const pos = spritePosition(s, now);
      this.drawBubble(s.colour, pos.col, pos.row, 1 + p * 0.35, 1 - p, 0);
    }
    if (this.cursor) this.drawRing(this.cursor.col, this.cursor.row, CURSOR_RING, 0.54, 3);
    ctx.restore();

    // Floating points.
    this.floats = this.floats.filter((f) => now - f.at < FLOAT_MS);
    for (const f of this.floats) {
      const p = (now - f.at) / FLOAT_MS;
      ctx.globalAlpha = 1 - p * p;
      ctx.font = `700 ${Math.max(14, cell * 0.55)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.strokeText(f.text, f.x, f.y - p * cell * 1.5);
      ctx.fillStyle = "#fff";
      ctx.fillText(f.text, f.x, f.y - p * cell * 1.5);
      ctx.globalAlpha = 1;
    }

    const moving = now < this.busyUntil || this.floats.length > 0;
    if (moving) this.requestDraw();
  }

  private drawBubble(colour: number, col: number, row: number, scale: number, alpha: number, dx: number): void {
    const { ctx, layout } = this;
    const size = layout.cell * BUBBLE_FILL * scale;
    const dpr = this.canvas.width / Math.max(1, this.canvas.clientWidth);
    const img = bubbleSprite(BUBBLE_COLOURS[colour] ?? "#888888", size * dpr);
    const c = cellCentre(layout, col, row);
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, c.x - size / 2 + dx, c.y - size / 2, size, size);
    ctx.globalAlpha = 1;
  }

  private drawRing(col: number, row: number, colour: string, radius: number, width = 2): void {
    const { ctx, layout } = this;
    const c = cellCentre(layout, col, row);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(c.x, c.y, layout.cell * radius * BUBBLE_FILL, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
