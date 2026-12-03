import { EMPTY, indexOf, type Board } from "./board";

export interface FallMove {
  col: number;
  fromRow: number;
  toRow: number;
  colour: number;
}

export interface SlideMove {
  fromCol: number;
  toCol: number;
}

/**
 * Drop bubbles down into gaps, column by column (mutates the board).
 * Returns one move per bubble that changed row.
 */
export function applyGravity(board: Board): FallMove[] {
  const { cols, rows, cells } = board;
  const moves: FallMove[] = [];
  for (let col = 0; col < cols; col++) {
    const base = col * rows;
    let write = 0;
    for (let read = 0; read < rows; read++) {
      const colour = cells[base + read]!;
      if (colour === EMPTY) continue;
      if (read !== write) {
        cells[base + write] = colour;
        cells[base + read] = EMPTY;
        moves.push({ col, fromRow: read, toRow: write, colour });
      }
      write++;
    }
  }
  return moves;
}

/**
 * Close up empty columns by sliding the columns to their right leftwards
 * (mutates the board). Call after applyGravity, so an empty column is one
 * whose bottom cell is empty. Returns one move per column that shifted.
 */
export function collapseColumns(board: Board): SlideMove[] {
  const { cols, rows, cells } = board;
  const moves: SlideMove[] = [];
  let write = 0;
  for (let read = 0; read < cols; read++) {
    if (cells[indexOf(board, read, 0)] === EMPTY) continue;
    if (read !== write) {
      cells.copyWithin(write * rows, read * rows, (read + 1) * rows);
      moves.push({ fromCol: read, toCol: write });
    }
    write++;
  }
  cells.fill(EMPTY, write * rows);
  return moves;
}
