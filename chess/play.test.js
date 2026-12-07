'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { execFileSync } = require('child_process');
const { parseMove, playGame } = require('./play');
const { createBoard, printBoard } = require('./board');

function mockIO(inputs) {
  const queue = [...inputs];
  const out = [];
  let reads = 0;
  return {
    readLine: async () => {
      reads++;
      return queue.length ? queue.shift() : null;
    },
    write: (text) => out.push(text),
    out,
    reads: () => reads,
  };
}

test('parseMove parses valid moves', () => {
  assert.deepEqual(parseMove('e2 e4'), { from: 'e2', to: 'e4' });
  assert.deepEqual(parseMove('  g1   f3 '), { from: 'g1', to: 'f3' });
  assert.deepEqual(parseMove('E2 E4'), { from: 'e2', to: 'e4' });
});

test('parseMove returns null for invalid input', () => {
  for (const bad of ['invalid', '', 'e2', 'e2e4', 'e9 e4', 'i2 i4', 'e2 e4 e5', null, undefined, 42]) {
    assert.equal(parseMove(bad), null, `expected null for ${String(bad)}`);
  }
});

test('playGame is an async function returning a promise', () => {
  assert.equal(playGame.constructor.name, 'AsyncFunction');
  const io = mockIO([]);
  const p = playGame(io.readLine, io.write);
  assert.ok(p instanceof Promise);
  return p;
});

test('prints initial board, prompts, and quits on EOF', async () => {
  const io = mockIO([]);
  const result = await playGame(io.readLine, io.write);
  assert.equal(result, 'quit');
  assert.equal(io.out[0], printBoard(createBoard()) + '\n');
  assert.match(io.out[1], /white to move/);
});

test('re-prompts on empty, malformed and illegal input without switching turn', async () => {
  const io = mockIO(['', 'nonsense', 'e2 e5', 'e7 e5']);
  const result = await playGame(io.readLine, io.write);
  assert.equal(result, 'quit');
  const text = io.out.join('');
  assert.equal((text.match(/Invalid input/g) || []).length, 2);
  assert.equal((text.match(/Illegal move/g) || []).length, 2);
  assert.equal((text.match(/white to move/g) || []).length, 5);
  assert.ok(!text.includes('black to move'));
  // board printed only once since no legal move happened
  assert.equal(io.out.filter((t) => t === printBoard(createBoard()) + '\n').length, 1);
});

test('switches turn after a legal move and prints the new board', async () => {
  const io = mockIO(['e2 e4']);
  await playGame(io.readLine, io.write);
  const text = io.out.join('');
  assert.match(text, /black to move/);
  const expected = createBoard();
  expected[6][4] = '.';
  expected[4][4] = 'P';
  assert.ok(io.out.includes(printBoard(expected) + '\n'));
});

test("ends with checkmate (fool's mate) and black wins", async () => {
  const io = mockIO(['f2 f3', 'e7 e5', 'g2 g4', 'd8 h4', 'a2 a3']);
  const result = await playGame(io.readLine, io.write);
  assert.equal(result, 'checkmate');
  assert.equal(io.out[io.out.length - 1], 'Checkmate, black wins\n');
  assert.equal(io.reads(), 4, 'should not read input after checkmate');
});

test('ends with checkmate and white wins (scholar\'s mate)', async () => {
  const io = mockIO(['e2 e4', 'e7 e5', 'f1 c4', 'b8 c6', 'd1 h5', 'g8 f6', 'h5 f7']);
  const result = await playGame(io.readLine, io.write);
  assert.equal(result, 'checkmate');
  assert.equal(io.out[io.out.length - 1], 'Checkmate, white wins\n');
});

test('ends with stalemate', async () => {
  // Shortest known stalemate (Sam Loyd)
  const moves = [
    'e2 e3', 'a7 a5', 'd1 h5', 'a8 a6', 'h5 a5', 'h7 h5', 'h2 h4', 'a6 h6',
    'a5 c7', 'f7 f6', 'c7 d7', 'e8 f7', 'd7 b7', 'd8 d3', 'b7 b8', 'd3 h7',
    'b8 c8', 'f7 g6', 'c8 e6',
  ];
  const io = mockIO(moves);
  const result = await playGame(io.readLine, io.write);
  assert.equal(result, 'stalemate');
  assert.equal(io.out[io.out.length - 1], 'Stalemate\n');
  assert.ok(!io.out.join('').includes('Illegal'));
});

test('importing play.js does not start a game', () => {
  const out = execFileSync(
    process.execPath,
    ['-e', `require(${JSON.stringify(path.join(__dirname, 'play.js'))})`],
    { input: '', encoding: 'utf8' }
  );
  assert.equal(out, '');
});

test('node chess/play.js runs a game from stdin', () => {
  const out = execFileSync(process.execPath, [path.join(__dirname, 'play.js')], {
    input: 'f2 f3\ne7 e5\ng2 g4\nd8 h4\n',
    encoding: 'utf8',
  });
  assert.ok(out.startsWith(printBoard(createBoard()) + '\n'));
  assert.match(out, /Checkmate, black wins\n$/);
});

test('node chess/play.js quits cleanly on EOF', () => {
  const out = execFileSync(process.execPath, [path.join(__dirname, 'play.js')], {
    input: 'e2 e4\n',
    encoding: 'utf8',
  });
  assert.match(out, /black to move/);
});
