'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createBoard, printBoard } = require('./board');

test('board is 8x8', () => {
  const board = createBoard();
  assert.equal(board.length, 8);
  for (const row of board) assert.equal(row.length, 8);
});

test('white pieces: row 7 is R N B Q K B N R, row 6 is eight P', () => {
  const board = createBoard();
  assert.deepEqual(board[7], ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R']);
  assert.deepEqual(board[6], Array(8).fill('P'));
  assert.equal(board[7][4], 'K', 'white king on e1');
});

test('black pieces: row 0 is r n b q k b n r, row 1 is eight p', () => {
  const board = createBoard();
  assert.deepEqual(board[0], ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r']);
  assert.deepEqual(board[1], Array(8).fill('p'));
  assert.equal(board[0][3], 'q', 'black queen on d8');
});

test('rows 2 to 5 contain only "."', () => {
  const board = createBoard();
  for (let r = 2; r <= 5; r++) assert.deepEqual(board[r], Array(8).fill('.'));
});

test('createBoard returns a fresh board each call', () => {
  const a = createBoard();
  a[0][0] = '.';
  assert.equal(createBoard()[0][0], 'r');
});

test('printBoard returns 8 lines of 8 characters separated by spaces', () => {
  const text = printBoard(createBoard());
  const lines = text.split('\n');
  assert.equal(lines.length, 8);
  for (const line of lines) {
    assert.match(line, /^\S( \S){7}$/);
  }
  assert.equal(
    text,
    [
      'r n b q k b n r',
      'p p p p p p p p',
      '. . . . . . . .',
      '. . . . . . . .',
      '. . . . . . . .',
      '. . . . . . . .',
      'P P P P P P P P',
      'R N B Q K B N R',
    ].join('\n')
  );
});
