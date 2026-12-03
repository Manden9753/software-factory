'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createBoard } = require('./board');
const { generateMoves } = require('./moves');

function emptyBoard() {
  return Array.from({ length: 8 }, () => Array(8).fill('.'));
}

/** Places a piece on an algebraic square, e.g. place(b, 'R', 'd4'). */
function place(board, piece, square) {
  const col = square.charCodeAt(0) - 97;
  const row = 8 - Number(square[1]);
  board[row][col] = piece;
}

function targets(moves, from) {
  return moves.filter((m) => m.from === from).map((m) => m.to).sort();
}

test('starting position gives 20 moves for each side', () => {
  const board = createBoard();
  assert.strictEqual(generateMoves(board, 'white').length, 20);
  assert.strictEqual(generateMoves(board, 'black').length, 20);
});

test('moves are {from, to} objects with algebraic squares', () => {
  const moves = generateMoves(createBoard(), 'white');
  for (const m of moves) {
    assert.deepStrictEqual(Object.keys(m).sort(), ['from', 'to']);
    assert.match(m.from, /^[a-h][1-8]$/);
    assert.match(m.to, /^[a-h][1-8]$/);
  }
  assert.ok(moves.some((m) => m.from === 'e2' && m.to === 'e4'));
});

test('lone rook on empty board has 14 moves', () => {
  const board = emptyBoard();
  place(board, 'R', 'd4');
  assert.strictEqual(generateMoves(board, 'white').length, 14);
  place(board, 'R', 'a1');
  board[4][3] = '.';
  assert.strictEqual(generateMoves(board, 'white').length, 14);
});

test('rook is blocked by own piece and captures first enemy piece', () => {
  const board = emptyBoard();
  place(board, 'R', 'd4');
  place(board, 'P', 'd5'); // own piece directly above
  place(board, 'n', 'f4'); // enemy two squares right
  place(board, 'n', 'g4'); // behind the first enemy
  const t = targets(generateMoves(board, 'white'), 'd4');
  assert.ok(!t.includes('d5'), 'cannot capture own piece');
  assert.ok(!t.includes('d6'), 'cannot jump own piece');
  assert.ok(t.includes('e4'));
  assert.ok(t.includes('f4'), 'can capture first enemy');
  assert.ok(!t.includes('g4'), 'cannot move beyond enemy');
  assert.deepStrictEqual(t, ['a4', 'b4', 'c4', 'd1', 'd2', 'd3', 'e4', 'f4']);
});

test('knight on b1 in the starting position yields exactly a3 and c3 (jumps pawns)', () => {
  const t = targets(generateMoves(createBoard(), 'white'), 'b1');
  assert.deepStrictEqual(t, ['a3', 'c3']);
});

test('knight on b1 on an empty board also reaches d2', () => {
  const board = emptyBoard();
  place(board, 'N', 'b1');
  assert.deepStrictEqual(targets(generateMoves(board, 'white'), 'b1'), ['a3', 'c3', 'd2']);
});

test('pawn cannot move forward onto an occupied square', () => {
  const board = emptyBoard();
  place(board, 'P', 'e2');
  place(board, 'p', 'e3');
  assert.deepStrictEqual(targets(generateMoves(board, 'white'), 'e2'), []);
  place(board, 'P', 'e3');
  // own pawn on e3 blocks too
  assert.deepStrictEqual(targets(generateMoves(board, 'white'), 'e2'), []);
});

test('pawn double step needs both squares empty', () => {
  const board = emptyBoard();
  place(board, 'P', 'e2');
  assert.deepStrictEqual(targets(generateMoves(board, 'white'), 'e2'), ['e3', 'e4']);
  place(board, 'p', 'e4');
  assert.deepStrictEqual(targets(generateMoves(board, 'white'), 'e2'), ['e3']);
  // no double step off the starting rank
  const b2 = emptyBoard();
  place(b2, 'P', 'e3');
  assert.deepStrictEqual(targets(generateMoves(b2, 'white'), 'e3'), ['e4']);
  // black pawn moves downward
  const b3 = emptyBoard();
  place(b3, 'p', 'd7');
  assert.deepStrictEqual(targets(generateMoves(b3, 'black'), 'd7'), ['d5', 'd6']);
});

test('pawn captures only diagonally onto enemy pieces', () => {
  const board = emptyBoard();
  place(board, 'P', 'e4');
  place(board, 'p', 'd5'); // enemy diagonal: capture
  place(board, 'N', 'f5'); // own diagonal: no capture
  place(board, 'p', 'e5'); // enemy in front: blocked, no capture
  assert.deepStrictEqual(targets(generateMoves(board, 'white'), 'e4'), ['d5']);
});

test('pawn on last rank is not promoted and has no moves', () => {
  const board = emptyBoard();
  place(board, 'P', 'a8');
  assert.deepStrictEqual(generateMoves(board, 'white'), []);
});

test('bishop, queen and king counts on empty board', () => {
  const b = emptyBoard();
  place(b, 'B', 'd4');
  assert.strictEqual(generateMoves(b, 'white').length, 13);
  const q = emptyBoard();
  place(q, 'q', 'd4');
  assert.strictEqual(generateMoves(q, 'black').length, 27);
  const k = emptyBoard();
  place(k, 'K', 'e1');
  assert.deepStrictEqual(targets(generateMoves(k, 'white'), 'e1'), ['d1', 'd2', 'e2', 'f1', 'f2']);
});

test('only pieces of the requested color move', () => {
  const board = emptyBoard();
  place(board, 'R', 'a1');
  place(board, 'r', 'h8');
  assert.ok(generateMoves(board, 'white').every((m) => m.from === 'a1'));
  assert.ok(generateMoves(board, 'black').every((m) => m.from === 'h8'));
});
