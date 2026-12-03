import { randomInt, type Rng } from "./rng";

/** Cell value meaning "no bubble here". */
export const EMPTY = -1;

/**
 * The board is a flat Int8Array stored column-major: index = col * rows + row.
 * Row 0 is the BOTTOM row, so gravity is a per-column compaction towards 0.
 * Each cell holds a colour index (0..colours-1) or EMPTY.
 */
export interface Board {
  readonly cols: number;
  readonly rows: number;
  readonly cells: Int8Array;
}

export interface Cell {
  col: number;
  row: number;
}

export function indexOf(board: Board, col: number, row: number): number {
  return col * board.rows + row;
}

export function cellOf(board: Board, index: number): Cell {
  return { col: Math.floor(index / board.rows), row: index % board.rows };
}

export function inBounds(board: Board, col: number, row: number): boolean {
  return col >= 0 && col < board.cols && row >= 0 && row < board.rows;
}

export function getCell(board: Board, col: number, row: number): number {
  if (!inBounds(board, col, row)) return EMPTY;
  return board.cells[indexOf(board, col, row)]!;
}

export function emptyBoard(cols: number, rows: number): Board {
  return { cols, rows, cells: new Int8Array(cols * rows).fill(EMPTY) };
}

export function cloneBoard(board: Board): Board {
  return { cols: board.cols, rows: board.rows, cells: board.cells.slice() };
}

/** Fill a board with random colours drawn from the rng. */
export function randomBoard(cols: number, rows: number, colours: number, rng: Rng): Board {
  const board = emptyBoard(cols, rows);
  for (let i = 0; i < board.cells.length; i++) board.cells[i] = randomInt(rng, colours);
  return board;
}

/**
 * Build a board from rows of text, top row first, for tests and debugging.
 * Digits are colour indices; "." is empty. Example: ["0.", "01"].
 */
export function boardFromRows(lines: string[]): Board {
  const rows = lines.length;
  const cols = lines[0]?.length ?? 0;
  const board = emptyBoard(cols, rows);
  lines.forEach((line, i) => {
    if (line.length !== cols) throw new Error(`Row ${i} has ${line.length} cells, expected ${cols}`);
    const row = rows - 1 - i;
    for (let col = 0; col < cols; col++) {
      const ch = line[col]!;
      board.cells[indexOf(board, col, row)] = ch === "." ? EMPTY : Number(ch);
    }
  });
  return board;
}

/** Inverse of boardFromRows: top row first. */
export function boardToRows(board: Board): string[] {
  const out: string[] = [];
  for (let row = board.rows - 1; row >= 0; row--) {
    let line = "";
    for (let col = 0; col < board.cols; col++) {
      const v = getCell(board, col, row);
      line += v === EMPTY ? "." : String(v);
    }
    out.push(line);
  }
  return out;
}

export function countBubbles(board: Board): number {
  let n = 0;
  for (const v of board.cells) if (v !== EMPTY) n++;
  return n;
}
