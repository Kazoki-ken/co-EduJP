export const BLOCKS_SIZE = 8;
/** Distinct hues: red, orange, yellow, green, cyan, blue, violet, pink. */
export const BLOCK_COLORS = ['#EF4444', '#F97316', '#EAB308', '#22C55E', '#06B6D4', '#3B82F6', '#8B5CF6', '#EC4899'] as const;

export type BlockGrid = number[][];
export interface BlockShape { id: number; cells: readonly (readonly [number, number])[]; color: number }

const patterns = [
  [[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]],
  [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]],
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [1, 1]], [[1, 0], [0, 1], [1, 1], [2, 1]],
  [[0, 0], [1, 0], [1, 1], [2, 1]], [[1, 0], [2, 0], [0, 1], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [1, 0], [2, 0], [2, 1]],
] as const;
let nextId = 0;

export const emptyBlockGrid = (): BlockGrid => Array.from({ length: BLOCKS_SIZE }, () => Array<number>(BLOCKS_SIZE).fill(-1));
/** Every piece in a tray gets its own colour, so no two look alike. */
export const newBlockTray = (): (BlockShape | null)[] => {
  const colors = BLOCK_COLORS.map((_, i) => i).sort(() => Math.random() - 0.5);
  return Array.from({ length: 3 }, (_, i) => ({
    id: ++nextId, cells: patterns[Math.floor(Math.random() * patterns.length)], color: colors[i],
  }));
};
export const blockShapeSize = (shape: BlockShape) => ({
  width: Math.max(...shape.cells.map(([x]) => x)) + 1,
  height: Math.max(...shape.cells.map(([, y]) => y)) + 1,
});

export function canPlaceBlock(grid: BlockGrid, shape: BlockShape, row: number, col: number): boolean {
  if (!Number.isInteger(row) || !Number.isInteger(col)) return false;
  return shape.cells.every(([x, y]) => {
    const r = row + y, c = col + x;
    return r >= 0 && r < BLOCKS_SIZE && c >= 0 && c < BLOCKS_SIZE && grid[r][c] === -1;
  });
}

export function blockFitsAnywhere(grid: BlockGrid, shape: BlockShape): boolean {
  const { width, height } = blockShapeSize(shape);
  for (let r = 0; r <= BLOCKS_SIZE - height; r++) for (let c = 0; c <= BLOCKS_SIZE - width; c++) {
    if (canPlaceBlock(grid, shape, r, c)) return true;
  }
  return false;
}

export function placeBlock(grid: BlockGrid, shape: BlockShape, row: number, col: number, combo = 0) {
  if (!canPlaceBlock(grid, shape, row, col)) throw new Error('Invalid block placement');
  const next = grid.map((line) => [...line]);
  shape.cells.forEach(([x, y]) => { next[row + y][col + x] = shape.color; });
  const rows = next.flatMap((line, index) => line.every((cell) => cell >= 0) ? [index] : []);
  const columns = Array.from({ length: BLOCKS_SIZE }, (_, c) => c).filter((c) => next.every((line) => line[c] >= 0));
  const cleared: string[] = [];
  for (let r = 0; r < BLOCKS_SIZE; r++) for (let c = 0; c < BLOCKS_SIZE; c++) {
    if (rows.includes(r) || columns.includes(c)) { cleared.push(`${r}:${c}`); next[r][c] = -1; }
  }
  const lines = rows.length + columns.length;
  const nextCombo = lines ? combo + 1 : 0;
  const perfect = lines > 0 && next.every((line) => line.every((cell) => cell === -1));
  const points = shape.cells.length * 10 + Math.round(lines * lines * 100 * Math.min(1 + Math.max(0, nextCombo - 1) * 0.5, 4)) + (perfect ? 150 : 0);
  return { grid: next, lines, cleared, combo: nextCombo, perfect, points };
}
