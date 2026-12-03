'use strict';

/**
 * Applying moves to a board. No castling, en passant or promotion.
 */

const { legalMoves } = require('./rules');

const FILES = 'abcdefgh';

/** Converts an algebraic square like "e2" to { row, col } board indices. */
function squareToIdx(square) {
  return { row: 8 - Number(square[1]), col: FILES.indexOf(square[0]) };
}

/** Returns the opposite color: 'white' <-> 'black'. */
function other(color) {
  if (color === 'white') return 'black';
  if (color === 'black') return 'white';
  throw new Error(`color must be "white" or "black", got ${color}`);
}

/**
 * Returns a new board with `move` applied for `color`.
 * Throws an Error if the move is not in legalMoves(board, color).
 * The original board is never modified.
 */
function applyMove(board, move, color) {
  const isLegal =
    move != null &&
    legalMoves(board, color).some((m) => m.from === move.from && m.to === move.to);
  if (!isLegal) {
    const desc = move ? `${move.from}-${move.to}` : String(move);
    throw new Error(`Illegal move for ${color}: ${desc}`);
  }
  const copy = board.map((row) => [...row]);
  const from = squareToIdx(move.from);
  const to = squareToIdx(move.to);
  copy[to.row][to.col] = copy[from.row][from.col];
  copy[from.row][from.col] = '.';
  return copy;
}

module.exports = { applyMove, other };
