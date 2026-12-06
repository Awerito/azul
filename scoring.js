const COLORS = ["blue", "orange-red", "red", "black-blue", "white-blue"];

export function colorAt(x, y) {
  return COLORS[(x + y * 4) % COLORS.length];
}

// Contiguous filled cells walking from (x, y) in direction (dx, dy), excluding (x, y)
function line(filled, x, y, dx, dy) {
  const cells = [];
  for (let i = 1; filled.has(`${x + dx * i},${y + dy * i}`); i++) {
    cells.push({ x: x + dx * i, y: y + dy * i });
  }
  return cells;
}

// Points a tile earns when placed on a wall that already holds `previous`
export function scorePlacement(previous, { x, y }) {
  const filled = new Set(previous.map((p) => `${p.x},${p.y}`));
  const rowCells = [...line(filled, x, y, -1, 0), ...line(filled, x, y, 1, 0)];
  const columnCells = [
    ...line(filled, x, y, 0, -1),
    ...line(filled, x, y, 0, 1),
  ];
  // A row or column only counts when the tile connects to it
  const row = rowCells.length > 0 ? rowCells.length + 1 : 0;
  const column = columnCells.length > 0 ? columnCells.length + 1 : 0;
  const sameColor = previous.filter((p) => colorAt(p.x, p.y) === colorAt(x, y));

  return {
    row,
    column,
    points: row + column || 1,
    connected: [...rowCells, ...columnCells],
    horizontalBonus: row === 5 ? 2 : 0,
    verticalBonus: column === 5 ? 7 : 0,
    colorBonus: sameColor.length === 4 ? 10 : 0,
  };
}

// Score of every placement, each against the wall as it was when it was placed
export function scorePlacements(placements) {
  return placements.map((p, i) => scorePlacement(placements.slice(0, i), p));
}
