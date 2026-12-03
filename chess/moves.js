'use strict';

/**
 * Pseudo-legal move generation for the board from board.js.
 * No check detection, castling, en passant or promotion.
 */

const FILES = 'abcdefgh';

const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const QUEEN_DIRS = [...ROOK_DIRS, ...BISHOP_DIRS];
const KNIGHT_JUMPS = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];

/** Converts board[row][col] coordinates to an algebraic square like "e2". */
function toSquare(row, col) {
  return FILES[col] + (8 - row);
}

function onBoard(row, col) {
  return row >= 0 && row < 8 && col >= 0 && col < 8;
}

function isWhitePiece(p) {
  return p !== '.' && p === p.toUpperCase();
}

function colorOf(p) {
  if (p === '.') return null;
  return isWhitePiece(p) ? 'white' : 'black';
}

function generateMoves(board, color) {
  if (color !== 'white' && color !== 'black') {
    throw new Error(`color must be "white" or "black", got ${color}`);
  }
  const moves = [];

  // Adds the move if the target is on the board and not an own piece.
  // Returns true if a sliding piece may continue past this square.
  function tryAdd(fromRow, fromCol, toRow, toCol) {
    if (!onBoard(toRow, toCol)) return false;
    const target = board[toRow][toCol];
    if (colorOf(target) === color) return false;
    moves.push({ from: toSquare(fromRow, fromCol), to: toSquare(toRow, toCol) });
    return target === '.';
  }

  function slide(row, col, dirs) {
    for (const [dr, dc] of dirs) {
      let r = row + dr;
      let c = col + dc;
      while (tryAdd(row, col, r, c)) {
        r += dr;
        c += dc;
      }
    }
  }

  function step(row, col, offsets) {
    for (const [dr, dc] of offsets) tryAdd(row, col, row + dr, col + dc);
  }

  function pawn(row, col) {
    const dir = color === 'white' ? -1 : 1;
    const startRow = color === 'white' ? 6 : 1;
    const from = toSquare(row, col);
    const one = row + dir;
    if (onBoard(one, col) && board[one][col] === '.') {
      moves.push({ from, to: toSquare(one, col) });
      const two = row + 2 * dir;
      if (row === startRow && board[two][col] === '.') {
        moves.push({ from, to: toSquare(two, col) });
      }
    }
    for (const dc of [-1, 1]) {
      const c = col + dc;
      if (!onBoard(one, c)) continue;
      const target = board[one][c];
      if (target !== '.' && colorOf(target) !== color) {
        moves.push({ from, to: toSquare(one, c) });
      }
    }
  }

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (colorOf(piece) !== color) continue;
      switch (piece.toLowerCase()) {
        case 'p': pawn(row, col); break;
        case 'n': step(row, col, KNIGHT_JUMPS); break;
        case 'b': slide(row, col, BISHOP_DIRS); break;
        case 'r': slide(row, col, ROOK_DIRS); break;
        case 'q': slide(row, col, QUEEN_DIRS); break;
        case 'k': step(row, col, QUEEN_DIRS); break;
        default: break;
      }
    }
  }
  return moves;
}

module.exports = { generateMoves, toSquare };
