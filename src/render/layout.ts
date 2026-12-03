import type { Cell } from "../engine";

/** Where the board sits inside the canvas, in CSS pixels. */
export interface Layout {
  cols: number;
  rows: number;
  /** Size of one cell. */
  cell: number;
  /** Top-left corner of the board. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Fit the largest whole-pixel square cells into the area, centred. */
export function computeLayout(areaWidth: number, areaHeight: number, cols: number, rows: number, padding = 4): Layout {
  const cell = Math.max(1, Math.floor(Math.min((areaWidth - 2 * padding) / cols, (areaHeight - 2 * padding) / rows)));
  const width = cell * cols;
  const height = cell * rows;
  return {
    cols,
    rows,
    cell,
    x: Math.floor((areaWidth - width) / 2),
    y: Math.floor((areaHeight - height) / 2),
    width,
    height,
  };
}

/** The cell under a point, or null if the point is off the board. Row 0 is the bottom. */
export function cellAtPoint(layout: Layout, px: number, py: number): Cell | null {
  const col = Math.floor((px - layout.x) / layout.cell);
  const fromTop = Math.floor((py - layout.y) / layout.cell);
  if (col < 0 || col >= layout.cols || fromTop < 0 || fromTop >= layout.rows) return null;
  return { col, row: layout.rows - 1 - fromTop };
}

/** Centre of a (possibly fractional, mid-animation) cell position. */
export function cellCentre(layout: Layout, col: number, row: number): { x: number; y: number } {
  return {
    x: layout.x + (col + 0.5) * layout.cell,
    y: layout.y + (layout.rows - 1 - row + 0.5) * layout.cell,
  };
}
