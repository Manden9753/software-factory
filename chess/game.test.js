'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createBoard } = require('./board');
const { applyMove, other } = require('./game');

function emptyBoard() {
  return Array.from({ length: 8 }, () => Array(8).fill('.'));
}

test('applyMove e2-e4 moves the pawn and returns a new board', () => {
  const board = createBoard();
  const snapshot = JSON.stringify(board);
  const next = applyMove(board, { from: 'e2', to: 'e4' }, 'white');
  assert.notStrictEqual(next, board);
  assert.strictEqual(next[4][4], 'P'); // e4
  assert.strictEqual(next[6][4], '.'); // e2
  assert.strictEqual(JSON.stringify(board), snapshot, 'original unchanged');
});

test('applyMove does not share row arrays with the original', () => {
  const board = createBoard();
  const next = applyMove(board, { from: 'g1', to: 'f3' }, 'white');
  next[0][0] = 'X';
  assert.strictEqual(board[0][0], 'r');
});

test('capture replaces the opponent piece', () => {
  const board = emptyBoard();
  board[7][4] = 'K'; // e1
  board[0][4] = 'k'; // e8
  board[4][3] = 'R'; // d4
  board[1][3] = 'n'; // d7
  const next = applyMove(board, { from: 'd4', to: 'd7' }, 'white');
  assert.strictEqual(next[1][3], 'R');
  assert.strictEqual(next[4][3], '.');
  assert.strictEqual(board[1][3], 'n', 'original unchanged');
});

test('black can move too', () => {
  const next = applyMove(createBoard(), { from: 'e7', to: 'e5' }, 'black');
  assert.strictEqual(next[3][4], 'p');
  assert.strictEqual(next[1][4], '.');
});

test('illegal moves throw', () => {
  const board = createBoard();
  assert.throws(() => applyMove(board, { from: 'e2', to: 'e5' }, 'white'), Error);
  // wrong color's piece
  assert.throws(() => applyMove(board, { from: 'e7', to: 'e5' }, 'white'), Error);
  // empty square
  assert.throws(() => applyMove(board, { from: 'e4', to: 'e5' }, 'white'), Error);
  // move leaving own king in check (pinned rook)
  const pinned = emptyBoard();
  pinned[7][4] = 'K'; // e1
  pinned[6][4] = 'R'; // e2
  pinned[0][4] = 'r'; // e8
  pinned[0][0] = 'k'; // a8
  assert.throws(() => applyMove(pinned, { from: 'e2', to: 'd2' }, 'white'), Error);
});

test('other returns the opposite color', () => {
  assert.strictEqual(other('white'), 'black');
  assert.strictEqual(other('black'), 'white');
  assert.throws(() => other('red'), Error);
});
