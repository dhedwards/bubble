import { EMPTY, cellOf, indexOf, type Board, type Cell } from "./board";

/** Smallest group that can be popped. */
export const MIN_GROUP = 3;

/**
 * Find the connected group of same-colour bubbles (4-way adjacency) that
 * contains the given cell. Iterative flood fill with an explicit stack.
 * Returns cell indices; empty if the cell is out of bounds or empty.
 */
export function findGroup(board: Board, col: number, row: number): number[] {
  const { cols, rows, cells } = board;
  if (col < 0 || col >= cols || row < 0 || row >= rows) return [];
  const start = indexOf(board, col, row);
  const colour = cells[start]!;
  if (colour === EMPTY) return [];

  const seen = new Uint8Array(cells.length);
  const stack = [start];
  const group: number[] = [];
  seen[start] = 1;

  while (stack.length > 0) {
    const i = stack.pop()!;
    group.push(i);
    const c = Math.floor(i / rows);
    const r = i % rows;
    // Neighbours: below, above, left, right.
    if (r > 0) visit(i - 1);
    if (r < rows - 1) visit(i + 1);
    if (c > 0) visit(i - rows);
    if (c < cols - 1) visit(i + rows);
  }
  return group;

  function visit(j: number) {
    if (!seen[j] && cells[j] === colour) {
      seen[j] = 1;
      stack.push(j);
    }
  }
}

/** Every group on the board (including singletons), each as cell indices. */
export function findAllGroups(board: Board): number[][] {
  const seen = new Uint8Array(board.cells.length);
  const groups: number[][] = [];
  for (let i = 0; i < board.cells.length; i++) {
    if (seen[i] || board.cells[i] === EMPTY) continue;
    const { col, row } = cellOf(board, i);
    const group = findGroup(board, col, row);
    for (const j of group) seen[j] = 1;
    groups.push(group);
  }
  return groups;
}

/** True if at least one group of MIN_GROUP or more remains. */
export function hasValidGroup(board: Board, min = MIN_GROUP): boolean {
  return findAllGroups(board).some((g) => g.length >= min);
}

/** The largest poppable group (for hints), or null if none. */
export function largestGroup(board: Board, min = MIN_GROUP): Cell[] | null {
  let best: number[] | null = null;
  for (const g of findAllGroups(board)) {
    if (g.length >= min && (!best || g.length > best.length)) best = g;
  }
  return best ? best.map((i) => cellOf(board, i)) : null;
}
