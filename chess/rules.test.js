'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createBoard } = require('./board');
const { generateMoves } = require('./moves');
const { isInCheck, legalMoves, isCheckmate, isStalemate } = require('./rules');

function emptyBoard() {
  return Array.from({ length: 8 }, () => Array(8).fill('.'));
}

function squareIdx(square) {
  return { row: 8 - Number(square[1]), col: square.charCodeAt(0) - 97 };
}

function place(board, piece, square) {
  const { row, col } = squareIdx(square);
  board[row][col] = piece;
}

function move(board, from, to) {
  const f = squareIdx(from);
  const t = squareIdx(to);
  board[t.row][t.col] = board[f.row][f.col];
  board[f.row][f.col] = '.';
}

function fromPieces(pieces) {
  const board = emptyBoard();
  for (const [piece, square] of pieces) place(board, piece, square);
  return board;
}

test('all four functions are exported', () => {
  for (const fn of [isInCheck, legalMoves, isCheckmate, isStalemate]) {
    assert.strictEqual(typeof fn, 'function');
  }
});

test('starting position: nobody in check, 20 legal moves each, no mate/stalemate', () => {
  const board = createBoard();
  for (const color of ['white', 'black']) {
    assert.strictEqual(isInCheck(board, color), false);
    assert.strictEqual(legalMoves(board, color).length, 20);
    assert.strictEqual(isCheckmate(board, color), false);
    assert.strictEqual(isStalemate(board, color), false);
  }
});

test('simple check by a rook', () => {
  const board = fromPieces([['K', 'e1'], ['r', 'e8'], ['k', 'a8']]);
  assert.strictEqual(isInCheck(board, 'white'), true);
  assert.strictEqual(isInCheck(board, 'black'), false);
  assert.strictEqual(isCheckmate(board, 'white'), false);
  // King must leave the e-file.
  const tos = legalMoves(board, 'white').map((m) => m.to).sort();
  assert.deepStrictEqual(tos, ['d1', 'd2', 'f1', 'f2']);
});

test('check on the black king by a white knight', () => {
  const board = fromPieces([['k', 'e8'], ['N', 'd6'], ['K', 'e1']]);
  assert.strictEqual(isInCheck(board, 'black'), true);
  assert.strictEqual(isInCheck(board, 'white'), false);
});

test('check by a pawn', () => {
  const board = fromPieces([['K', 'e1'], ['p', 'd2'], ['k', 'e8']]);
  assert.strictEqual(isInCheck(board, 'white'), true);
});

test('legalMoves keeps {from, to} shape and is a subset of generateMoves', () => {
  const board = fromPieces([['K', 'e1'], ['r', 'e8'], ['k', 'a8'], ['R', 'a1']]);
  const pseudo = generateMoves(board, 'white').map((m) => `${m.from}${m.to}`);
  const legal = legalMoves(board, 'white');
  for (const m of legal) {
    assert.deepStrictEqual(Object.keys(m).sort(), ['from', 'to']);
    assert.ok(pseudo.includes(`${m.from}${m.to}`));
  }
  // The a1 rook cannot block the e-file in one move, so only king moves remain.
  assert.ok(legal.every((m) => m.from === 'e1'));
});

test('pinned piece cannot move off the pin line', () => {
  const board = fromPieces([['K', 'e1'], ['B', 'e2'], ['r', 'e8'], ['k', 'a8']]);
  assert.strictEqual(isInCheck(board, 'white'), false);
  const bishopMoves = legalMoves(board, 'white').filter((m) => m.from === 'e2');
  assert.strictEqual(bishopMoves.length, 0);
});

test('capturing the checking piece is legal', () => {
  const board = fromPieces([['K', 'e1'], ['r', 'e2'], ['k', 'e8']]);
  const moves = legalMoves(board, 'white');
  assert.ok(moves.some((m) => m.from === 'e1' && m.to === 'e2'));
});

test("Fool's Mate is checkmate for white", () => {
  const board = createBoard();
  move(board, 'f2', 'f3');
  move(board, 'e7', 'e5');
  move(board, 'g2', 'g4');
  move(board, 'd8', 'h4');
  assert.strictEqual(isInCheck(board, 'white'), true);
  assert.deepStrictEqual(legalMoves(board, 'white'), []);
  assert.strictEqual(isCheckmate(board, 'white'), true);
  assert.strictEqual(isStalemate(board, 'white'), false);
  assert.strictEqual(isCheckmate(board, 'black'), false);
});

test('back-rank mate for black', () => {
  const board = fromPieces([
    ['k', 'g8'], ['p', 'f7'], ['p', 'g7'], ['p', 'h7'],
    ['R', 'a8'], ['K', 'g1'],
  ]);
  assert.strictEqual(isCheckmate(board, 'black'), true);
});

test('stalemate: black king in the corner', () => {
  const board = fromPieces([['k', 'h8'], ['Q', 'g6'], ['K', 'f7']]);
  assert.strictEqual(isInCheck(board, 'black'), false);
  assert.deepStrictEqual(legalMoves(board, 'black'), []);
  assert.strictEqual(isStalemate(board, 'black'), true);
  assert.strictEqual(isCheckmate(board, 'black'), false);
  assert.strictEqual(isStalemate(board, 'white'), false);
});

test('stalemate for white', () => {
  const board = fromPieces([['K', 'a1'], ['q', 'b3'], ['k', 'c2']]);
  assert.strictEqual(isStalemate(board, 'white'), true);
  assert.strictEqual(isCheckmate(board, 'white'), false);
});

test('legalMoves does not mutate the original board', () => {
  const board = createBoard();
  move(board, 'e2', 'e4');
  move(board, 'd7', 'd5');
  const snapshot = JSON.stringify(board);
  legalMoves(board, 'white');
  legalMoves(board, 'black');
  isCheckmate(board, 'white');
  isStalemate(board, 'black');
  assert.strictEqual(JSON.stringify(board), snapshot);
});

test('invalid color throws', () => {
  assert.throws(() => isInCheck(createBoard(), 'red'));
  assert.throws(() => legalMoves(createBoard(), 'red'));
});
