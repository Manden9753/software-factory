'use strict';

const BACK_RANK = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

/**
 * Returns an 8x8 array of strings in the standard starting position.
 * Row 0 = rank 8 (black side), row 7 = rank 1 (white side).
 * White pieces are uppercase, black lowercase, empty squares ".".
 */
function createBoard() {
  const board = [];
  board.push([...BACK_RANK]);
  board.push(Array(8).fill('p'));
  for (let i = 0; i < 4; i++) board.push(Array(8).fill('.'));
  board.push(Array(8).fill('P'));
  board.push(BACK_RANK.map((p) => p.toUpperCase()));
  return board;
}

/**
 * Returns the board as an 8-line string, squares separated by spaces.
 */
function printBoard(board) {
  return board.map((row) => row.join(' ')).join('\n');
}

module.exports = { createBoard, printBoard };

if (require.main === module) {
  console.log(printBoard(createBoard()));
}
