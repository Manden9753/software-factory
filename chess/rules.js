'use strict';

/**
 * Check, checkmate and stalemate detection on top of moves.js.
 * No castling, en passant or promotion.
 */

const { generateMoves, toSquare } = require('./moves');

const FILES = 'abcdefgh';

/** Converts an algebraic square like "e2" to { row, col } board indices. */
function squareToIdx(square) {
  return { row: 8 - Number(square[1]), col: FILES.indexOf(square[0]) };
}

function opponent(color) {
  if (color !== 'white' && color !== 'black') {
    throw new Error(`color must be "white" or "black", got ${color}`);
  }
  return color === 'white' ? 'black' : 'white';
}

function findKing(board, color) {
  const king = color === 'white' ? 'K' : 'k';
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      if (board[row][col] === king) return toSquare(row, col);
    }
  }
  return null;
}

/** Returns a new board with the move applied; the original is untouched. */
function applyMove(board, move) {
  const copy = board.map((row) => [...row]);
  const from = squareToIdx(move.from);
  const to = squareToIdx(move.to);
  copy[to.row][to.col] = copy[from.row][from.col];
  copy[from.row][from.col] = '.';
  return copy;
}

/** True if any opponent move (pseudo-legal) targets the king of `color`. */
function isInCheck(board, color) {
  const enemy = opponent(color);
  const kingSquare = findKing(board, color);
  if (!kingSquare) return false;
  return generateMoves(board, enemy).some((m) => m.to === kingSquare);
}

/** generateMoves filtered to moves that do not leave the own king attacked. */
function legalMoves(board, color) {
  opponent(color); // validates color
  return generateMoves(board, color).filter(
    (move) => !isInCheck(applyMove(board, move), color)
  );
}

function isCheckmate(board, color) {
  return isInCheck(board, color) && legalMoves(board, color).length === 0;
}

function isStalemate(board, color) {
  return !isInCheck(board, color) && legalMoves(board, color).length === 0;
}

module.exports = { isInCheck, legalMoves, isCheckmate, isStalemate };
