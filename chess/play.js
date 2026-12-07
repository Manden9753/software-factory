'use strict';

/**
 * A small playable terminal chess game.
 * Usage: node chess/play.js
 * Enter moves as "<from> <to>", e.g. "e2 e4".
 * No castling, en passant or promotion.
 */

const { createBoard, printBoard } = require('./board');
const { isCheckmate, isStalemate, isInCheck } = require('./rules');
const { applyMove, other } = require('./game');

const MOVE_RE = /^([a-h][1-8])\s+([a-h][1-8])$/;

/**
 * Parses text like "e2 e4" into { from: 'e2', to: 'e4' }.
 * Returns null for anything else.
 */
function parseMove(text) {
  if (typeof text !== 'string') return null;
  const match = MOVE_RE.exec(text.trim().toLowerCase());
  if (!match) return null;
  return { from: match[1], to: match[2] };
}

/**
 * Runs a game loop. White starts.
 * readLine: async () => string | null (null = input ended)
 * write: (text: string) => void
 * Resolves to 'checkmate', 'stalemate' or 'quit'.
 */
async function playGame(readLine, write) {
  let board = createBoard();
  let color = 'white';

  for (;;) {
    write(printBoard(board) + '\n');

    if (isCheckmate(board, color)) {
      write(`Checkmate, ${other(color)} wins\n`);
      return 'checkmate';
    }
    if (isStalemate(board, color)) {
      write('Stalemate\n');
      return 'stalemate';
    }
    if (isInCheck(board, color)) write(`${color} is in check\n`);

    for (;;) {
      write(`${color} to move (e.g. e2 e4): `);
      const line = await readLine();
      if (line === null || line === undefined) {
        write('\nGame ended\n');
        return 'quit';
      }
      const move = parseMove(line);
      if (!move) {
        write('Invalid input, enter a move like "e2 e4"\n');
        continue;
      }
      try {
        board = applyMove(board, move, color);
      } catch (err) {
        write(`Illegal move: ${move.from} ${move.to}\n`);
        continue;
      }
      break;
    }

    color = other(color);
  }
}

module.exports = { parseMove, playGame };

if (require.main === module) {
  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  const lines = [];
  const waiters = [];
  let ended = false;

  rl.on('line', (line) => {
    if (waiters.length) waiters.shift()(line);
    else lines.push(line);
  });
  rl.on('close', () => {
    ended = true;
    while (waiters.length) waiters.shift()(null);
  });

  const readLine = () => {
    if (lines.length) return Promise.resolve(lines.shift());
    if (ended) return Promise.resolve(null);
    return new Promise((resolve) => waiters.push(resolve));
  };
  const write = (text) => process.stdout.write(text);

  playGame(readLine, write).then(() => rl.close());
}
