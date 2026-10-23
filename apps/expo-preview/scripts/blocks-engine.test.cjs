const { test } = require('node:test');
const assert = require('node:assert/strict');
const { canPlaceBlock, emptyBlockGrid, placeBlock, blockFitsAnywhere } = require('../src/lib/blocks-engine.ts');
const dot = { id: 1, color: 0, cells: [[0, 0]] };
const square = { id: 2, color: 1, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] };

test('drops outside all four board edges and occupied cells are rejected without mutation', () => {
  const grid = emptyBlockGrid(); grid[2][2] = 3;
  for (const [r, c] of [[-1, 0], [0, -1], [7, 0], [0, 7], [2, 2], [0.5, 0]]) {
    assert.equal(canPlaceBlock(grid, square, r, c), false);
    assert.throws(() => placeBlock(grid, square, r, c));
  }
  assert.equal(grid[2][2], 3); assert.equal(grid[0][0], -1);
  assert.equal(canPlaceBlock(grid, square, 6, 6), true);
});
test('crossing full row and column clear together, without deleting unrelated blocks', () => {
  const grid = emptyBlockGrid();
  for (let i = 1; i < 8; i++) { grid[0][i] = 1; grid[i][0] = 2; }
  grid[5][5] = 4;
  const result = placeBlock(grid, dot, 0, 0);
  assert.equal(result.lines, 2); assert.equal(result.cleared.length, 15);
  assert.equal(result.points, 410); assert.equal(result.grid[5][5], 4);
  assert.equal(result.grid[0][7], -1); assert.equal(result.grid[7][0], -1);
  assert.equal(grid[0][1], 1);
});
test('last gap awards perfect-clear and combo bonus, and non-clears reset combo', () => {
  const grid = emptyBlockGrid(); for (let c = 1; c < 8; c++) grid[0][c] = 2;
  const result = placeBlock(grid, dot, 0, 0, 1);
  assert.equal(result.perfect, true); assert.equal(result.combo, 2); assert.equal(result.points, 310);
  assert.equal(placeBlock(result.grid, dot, 3, 3, result.combo).combo, 0);
});
test('game-over detection checks whole shapes, including bottom-right placements', () => {
  const grid = Array.from({ length: 8 }, () => Array(8).fill(0));
  assert.equal(blockFitsAnywhere(grid, square), false);
  for (const [x, y] of square.cells) grid[6 + y][6 + x] = -1;
  assert.equal(blockFitsAnywhere(grid, square), true);
  grid[7][7] = 0; assert.equal(blockFitsAnywhere(grid, square), false);
});
