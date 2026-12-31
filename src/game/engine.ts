// Sagolunden match-3 engine: pure board logic, no React. The UI drives
// animation by applying these steps with pauses between them.

import { COLS, ROWS, type LevelDef } from "./data";

export type Special = "none" | "lineH" | "lineV" | "bomb" | "rainbow" | "key";

export interface Tile {
  id: number;
  /** 0-5 crystal colour, -1 rainbow fairy, -2 fairy key */
  color: number;
  special: Special;
  row: number;
  col: number;
  clearing?: boolean;
  /** render start row for fall-in animation (new tiles spawn above) */
  fromRow?: number;
  born?: boolean;
}

export interface Obstacle {
  type: "thorn" | "frost";
  hp: number;
}

export type ObstacleMap = Map<string, Obstacle>;

export const cellKey = (r: number, c: number) => `${r},${c}`;
export const parseKey = (k: string): [number, number] => {
  const [r = 0, c = 0] = k.split(",").map(Number);
  return [r, c];
};
const inBoard = (r: number, c: number) => r >= 0 && r < ROWS && c >= 0 && c < COLS;

let nextId = 1;
export const newTileId = () => nextId++;

const randColor = (colorCount: number) => Math.floor(Math.random() * colorCount);

export interface BoardSetup {
  tiles: Tile[];
  obstacles: ObstacleMap;
  flowers: Set<string>;
}

export function createBoard(level: LevelDef): BoardSetup {
  const obstacles: ObstacleMap = new Map();
  for (const k of level.thorns ?? []) obstacles.set(k, { type: "thorn", hp: 1 });
  for (const k of level.frost ?? []) obstacles.set(k, { type: "frost", hp: 2 });
  const flowers = new Set(level.flowers ?? []);

  let lastTiles: Tile[] | null = null;
  for (let attempt = 0; attempt < 200; attempt++) {
    const tiles: Tile[] = [];
    const grid: (number | null)[][] = Array.from({ length: ROWS }, () =>
      Array.from({ length: COLS }, () => null),
    );
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (obstacles.get(cellKey(r, c))?.type === "thorn") continue;
        if (level.keyAt === cellKey(r, c)) {
          tiles.push({ id: newTileId(), color: -2, special: "key", row: r, col: c });
          continue;
        }
        // Pick a colour that doesn't complete a match of three.
        let color = randColor(level.colorCount);
        for (let tries = 0; tries < 20; tries++) {
          const left1 = c >= 1 ? grid[r]?.[c - 1] : null;
          const left2 = c >= 2 ? grid[r]?.[c - 2] : null;
          const up1 = r >= 1 ? grid[r - 1]?.[c] : null;
          const up2 = r >= 2 ? grid[r - 2]?.[c] : null;
          if (!((left1 === color && left2 === color) || (up1 === color && up2 === color))) break;
          color = randColor(level.colorCount);
        }
        const rowArr = grid[r];
        if (rowArr) rowArr[c] = color;
        tiles.push({ id: newTileId(), color, special: "none", row: r, col: c });
      }
    }
    if (findMove(tiles, obstacles)) return { tiles, obstacles, flowers };
    lastTiles = tiles;
  }
  // Extremely unlikely fallback: shuffle the last generated board into
  // a playable one (shuffleBoard guarantees a valid move) instead of
  // failing the level outright.
  if (lastTiles) {
    return { tiles: shuffleBoard(lastTiles, obstacles, level.colorCount), obstacles, flowers };
  }
  throw new Error("Kunde inte skapa bräde");
}

export function gridOf(tiles: Tile[]): (Tile | null)[][] {
  const grid: (Tile | null)[][] = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => null),
  );
  for (const t of tiles) {
    const rowArr = grid[t.row];
    if (rowArr) rowArr[t.col] = t;
  }
  return grid;
}

export interface MatchGroup {
  cells: string[];
  color: number;
  dir: "h" | "v";
}

export function findMatches(tiles: Tile[]): MatchGroup[] {
  const grid = gridOf(tiles);
  const groups: MatchGroup[] = [];
  const colorAt = (r: number, c: number) => grid[r]?.[c]?.color ?? -99;

  for (let r = 0; r < ROWS; r++) {
    let c = 0;
    while (c < COLS) {
      const color = colorAt(r, c);
      if (color < 0) {
        c++;
        continue;
      }
      let end = c;
      while (end + 1 < COLS && colorAt(r, end + 1) === color) end++;
      if (end - c + 1 >= 3) {
        groups.push({
          cells: Array.from({ length: end - c + 1 }, (_, i) => cellKey(r, c + i)),
          color,
          dir: "h",
        });
      }
      c = end + 1;
    }
  }
  for (let c = 0; c < COLS; c++) {
    let r = 0;
    while (r < ROWS) {
      const color = colorAt(r, c);
      if (color < 0) {
        r++;
        continue;
      }
      let end = r;
      while (end + 1 < ROWS && colorAt(end + 1, c) === color) end++;
      if (end - r + 1 >= 3) {
        groups.push({
          cells: Array.from({ length: end - r + 1 }, (_, i) => cellKey(r + i, c)),
          color,
          dir: "v",
        });
      }
      r = end + 1;
    }
  }
  return groups;
}

export interface Move {
  a: string;
  b: string;
}

const isSwappable = (tile: Tile | null | undefined, obstacles: ObstacleMap): tile is Tile => {
  if (!tile) return false;
  // Frozen crystals are pinned in the frost and can't be swapped.
  return obstacles.get(cellKey(tile.row, tile.col))?.type !== "frost";
};

export function findMove(tiles: Tile[], obstacles: ObstacleMap): Move | null {
  const grid = gridOf(tiles);
  const dirs: [number, number][] = [
    [0, 1],
    [1, 0],
  ];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const a = grid[r]?.[c];
      if (!isSwappable(a, obstacles)) continue;
      for (const [dr, dc] of dirs) {
        const r2 = r + dr;
        const c2 = c + dc;
        if (!inBoard(r2, c2)) continue;
        const b = grid[r2]?.[c2];
        if (!isSwappable(b, obstacles)) continue;
        // Rainbow fairy or two specials always make a legal move.
        if (a.special === "rainbow" || b.special === "rainbow") {
          return { a: cellKey(r, c), b: cellKey(r2, c2) };
        }
        if (a.special !== "none" && a.special !== "key" && b.special !== "none" && b.special !== "key") {
          return { a: cellKey(r, c), b: cellKey(r2, c2) };
        }
        const swapped = tiles.map((t) => {
          if (t.id === a.id) return { ...t, row: r2, col: c2 };
          if (t.id === b.id) return { ...t, row: r, col: c };
          return t;
        });
        if (findMatches(swapped).length > 0) {
          return { a: cellKey(r, c), b: cellKey(r2, c2) };
        }
      }
    }
  }
  return null;
}

export interface SpecialPlan {
  cell: string;
  special: Special;
  color: number;
}

/**
 * Decide if this cascade step creates a special tile, and where.
 * L/T intersection -> flower bomb, 5 in a row -> rainbow fairy,
 * 4 in a row -> firefly (line). Prefers a cell the player just swapped.
 */
export function planSpecial(
  groups: MatchGroup[],
  tiles: Tile[],
  obstacles: ObstacleMap,
  preferredCells: string[],
): SpecialPlan | null {
  const grid = gridOf(tiles);
  const usable = (cell: string) => {
    const [r, c] = parseKey(cell);
    const tile = grid[r]?.[c];
    if (!tile || tile.special !== "none") return false;
    return obstacles.get(cell)?.type !== "frost";
  };
  const pick = (cells: string[]): string | null => {
    const preferred = preferredCells.find((p) => cells.includes(p) && usable(p));
    if (preferred) return preferred;
    const middle = cells[Math.floor(cells.length / 2)];
    if (middle && usable(middle)) return middle;
    return cells.find(usable) ?? null;
  };

  // Intersection of a horizontal and vertical group -> bomb.
  const hCells = new Map<string, MatchGroup>();
  for (const g of groups) if (g.dir === "h") for (const cell of g.cells) hCells.set(cell, g);
  for (const g of groups) {
    if (g.dir !== "v") continue;
    for (const cell of g.cells) {
      const h = hCells.get(cell);
      if (h && usable(cell)) return { cell, special: "bomb", color: g.color };
    }
  }
  const sorted = [...groups].sort((a, b) => b.cells.length - a.cells.length);
  for (const g of sorted) {
    if (g.cells.length >= 5) {
      const cell = pick(g.cells);
      if (cell) return { cell, special: "rainbow", color: -1 };
    }
  }
  for (const g of sorted) {
    if (g.cells.length === 4) {
      const cell = pick(g.cells);
      if (cell) return { cell, special: g.dir === "h" ? "lineH" : "lineV", color: g.color };
    }
  }
  return null;
}

export interface ClearResult {
  clearIds: Set<number>;
  clearCells: { r: number; c: number; color: number }[];
  damagedThorns: string[];
  damagedFrost: string[];
  bloomedFlowers: string[];
  collected: number[];
  pendingBombs: { r: number; c: number }[];
  triggeredSpecials: Special[];
}

/**
 * Expand a set of seed cells (matched cells and/or blast cells) into the
 * full clear: chained specials, frost damage, thorn damage, flower blooms.
 * `matchedCells` are the cells that formed matches — thorns next to those
 * take damage. `protectCell` is where a new special is being born and
 * must survive this step.
 */
export function computeClear(
  tiles: Tile[],
  obstacles: ObstacleMap,
  flowers: Set<string>,
  seedCells: Set<string>,
  matchedCells: Set<string>,
  protectCell: string | null,
): ClearResult {
  const grid = gridOf(tiles);
  const clearIds = new Set<number>();
  const clearCells: ClearResult["clearCells"] = [];
  const damagedThorns = new Set<string>();
  const damagedFrost = new Set<string>();
  const bloomedFlowers = new Set<string>();
  const collected = [0, 0, 0, 0, 0, 0];
  const pendingBombs: { r: number; c: number }[] = [];
  const triggeredSpecials: Special[] = [];
  const visited = new Set<string>();
  const queue: string[] = [...seedCells];

  const enqueue = (r: number, c: number) => {
    if (inBoard(r, c)) queue.push(cellKey(r, c));
  };

  while (queue.length > 0) {
    const cell = queue.shift();
    if (!cell || visited.has(cell)) continue;
    visited.add(cell);
    if (cell === protectCell) continue;
    const [r, c] = parseKey(cell);
    const obstacle = obstacles.get(cell);

    if (obstacle?.type === "thorn") {
      damagedThorns.add(cell);
      continue;
    }
    const tile = grid[r]?.[c];
    if (!tile || tile.special === "key") continue;

    if (obstacle?.type === "frost") {
      damagedFrost.add(cell);
      if (obstacle.hp > 1) continue; // ice cracks, crystal stays
      // hp 1: frost breaks and the crystal clears with it
    }

    clearIds.add(tile.id);
    clearCells.push({ r, c, color: tile.color });
    if (tile.color >= 0) {
      const cur = collected[tile.color] ?? 0;
      collected[tile.color] = cur + 1;
    }
    if (flowers.has(cell)) bloomedFlowers.add(cell);

    if (tile.special === "lineH") {
      triggeredSpecials.push("lineH");
      for (let cc = 0; cc < COLS; cc++) enqueue(r, cc);
    } else if (tile.special === "lineV") {
      triggeredSpecials.push("lineV");
      for (let rr = 0; rr < ROWS; rr++) enqueue(rr, c);
    } else if (tile.special === "bomb") {
      triggeredSpecials.push("bomb");
      for (let rr = r - 1; rr <= r + 1; rr++)
        for (let cc = c - 1; cc <= c + 1; cc++) enqueue(rr, cc);
      pendingBombs.push({ r, c }); // flower bombs bloom twice
    } else if (tile.special === "rainbow") {
      triggeredSpecials.push("rainbow");
      // Caught in a blast: clears the most common colour on the board.
      const counts = [0, 0, 0, 0, 0, 0];
      for (const t of tiles) {
        if (t.color >= 0 && !clearIds.has(t.id)) {
          counts[t.color] = (counts[t.color] ?? 0) + 1;
        }
      }
      let best = 0;
      for (let i = 1; i < counts.length; i++) {
        if ((counts[i] ?? 0) > (counts[best] ?? 0)) best = i;
      }
      for (const t of tiles) if (t.color === best) enqueue(t.row, t.col);
    }
  }

  // Thorns next to a match take damage even if no blast touched them.
  for (const cell of matchedCells) {
    const [r, c] = parseKey(cell);
    for (const [dr, dc] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ] as [number, number][]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBoard(nr, nc) && obstacles.get(cellKey(nr, nc))?.type === "thorn") {
        damagedThorns.add(cellKey(nr, nc));
      }
    }
  }

  return {
    clearIds,
    clearCells,
    damagedThorns: [...damagedThorns],
    damagedFrost: [...damagedFrost],
    bloomedFlowers: [...bloomedFlowers],
    collected,
    pendingBombs,
    triggeredSpecials,
  };
}

/**
 * Apply gravity + refill. Thorn cells and frost cells (pinned crystal)
 * segment each column; tiles fall within their segment and new crystals
 * spawn above the segment top.
 */
export function applyGravity(
  tiles: Tile[],
  obstacles: ObstacleMap,
  colorCount: number,
): Tile[] {
  const grid = gridOf(tiles);
  const result: Tile[] = [];

  for (let c = 0; c < COLS; c++) {
    let segmentBottom = ROWS - 1;
    const flushSegment = (segmentTop: number, bottom: number) => {
      if (bottom < segmentTop) return;
      const existing: Tile[] = [];
      for (let r = bottom; r >= segmentTop; r--) {
        const t = grid[r]?.[c];
        if (t) existing.push(t);
      }
      let writeRow = bottom;
      for (const t of existing) {
        result.push({ ...t, row: writeRow, col: c, clearing: false });
        writeRow--;
      }
      let spawnIndex = 0;
      while (writeRow >= segmentTop) {
        spawnIndex++;
        result.push({
          id: newTileId(),
          color: randColor(colorCount),
          special: "none",
          row: writeRow,
          col: c,
          fromRow: segmentTop - spawnIndex,
          born: true,
        });
        writeRow--;
      }
    };

    for (let r = ROWS - 1; r >= 0; r--) {
      const obstacle = obstacles.get(cellKey(r, c));
      if (obstacle?.type === "thorn") {
        flushSegment(r + 1, segmentBottom);
        segmentBottom = r - 1;
      } else if (obstacle?.type === "frost") {
        flushSegment(r + 1, segmentBottom);
        const pinned = grid[r]?.[c];
        if (pinned) result.push({ ...pinned, row: r, col: c, clearing: false });
        segmentBottom = r - 1;
      }
    }
    flushSegment(0, segmentBottom);
  }
  return result;
}

/**
 * Construct a guaranteed legal move by recolouring four movable cells
 * in a row or column to the pattern X, X, Y, X, so swapping the last
 * two cells makes three in a row. Every candidate is verified (no
 * instant match, a move exists) before it is returned, so the result
 * is a playable board. Returns null only if no four-in-a-line of
 * movable cells exists at all.
 */
function forceValidMove(
  tiles: Tile[],
  obstacles: ObstacleMap,
  colorCount: number,
): Tile[] | null {
  const grid = gridOf(tiles);
  const movable = (r: number, c: number): Tile | null => {
    const t = grid[r]?.[c] ?? null;
    if (!t || t.color < 0 || t.special !== "none") return null;
    if (obstacles.get(cellKey(r, c))?.type === "frost") return null;
    return t;
  };
  const runs: [number, number][][] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c + 3 < COLS; c++) {
      const cells: [number, number][] = [
        [r, c],
        [r, c + 1],
        [r, c + 2],
        [r, c + 3],
      ];
      if (cells.every(([rr, cc]) => movable(rr, cc))) runs.push(cells);
    }
  }
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r + 3 < ROWS; r++) {
      const cells: [number, number][] = [
        [r, c],
        [r + 1, c],
        [r + 2, c],
        [r + 3, c],
      ];
      if (cells.every(([rr, cc]) => movable(rr, cc))) runs.push(cells);
    }
  }
  for (const cells of runs) {
    for (let x = 0; x < colorCount; x++) {
      for (let y = 0; y < colorCount; y++) {
        if (x === y) continue;
        const colors = [x, x, y, x];
        const next = tiles.map((t) => {
          const idx = cells.findIndex(([r, c]) => t.row === r && t.col === c);
          return idx >= 0 ? { ...t, color: colors[idx] ?? t.color } : t;
        });
        if (findMatches(next).length === 0 && findMove(next, obstacles)) return next;
      }
    }
  }
  return null;
}

/** Shuffle colours of movable crystals until no instant match and a move exists.
 *  If random shuffling cannot find one, a move is constructed instead
 *  (forceValidMove); if even that is impossible (no four movable cells
 *  in a line), fresh colours are generated until a playable board
 *  appears. The original board is never handed back as a fallback — it
 *  may be dead or already contain matches — so this either returns a
 *  board with no instant match and at least one valid move, or throws.
 *  `colorCount` is the level's palette size; when omitted it is derived
 *  from the colours on the board. */
export function shuffleBoard(
  tiles: Tile[],
  obstacles: ObstacleMap,
  colorCount?: number,
): Tile[] {
  const movable = tiles.filter(
    (t) => t.color >= 0 && t.special === "none" && obstacles.get(cellKey(t.row, t.col))?.type !== "frost",
  );
  const colors = movable.map((t) => t.color);
  const paletteSize =
    colorCount ??
    Math.max(1, ...tiles.filter((t) => t.color >= 0).map((t) => t.color)) + 1;
  for (let attempt = 0; attempt < 300; attempt++) {
    const shuffled = [...colors];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i] ?? 0;
      shuffled[i] = shuffled[j] ?? 0;
      shuffled[j] = tmp;
    }
    const colorById = new Map(movable.map((t, i) => [t.id, shuffled[i] ?? 0]));
    const next = tiles.map((t) => {
      const color = colorById.get(t.id);
      return color === undefined ? t : { ...t, color };
    });
    if (findMatches(next).length === 0 && findMove(next, obstacles)) return next;
  }
  // Random shuffling failed (vanishingly rare): construct a guaranteed
  // move instead of handing back a dead board.
  const forced = forceValidMove(tiles, obstacles, paletteSize);
  if (forced) return forced;
  // No four movable cells in a line, so no move can be constructed on
  // this layout (heavy thorns/frost/specials). Generate fresh colours
  // for the movable crystals — not just a permutation of the existing
  // ones, whose distribution may itself be unplayable — until a board
  // with no instant match and a valid move appears. A fresh board
  // without matches but also without a move gets one construction
  // attempt too: forceValidMove can succeed there even when the
  // original board's pre-existing matches blocked it.
  const movableIds = new Set(movable.map((t) => t.id));
  for (let attempt = 0; attempt < 1000; attempt++) {
    // Constructive generation, not pure random colours: a random
    // 8x8 board almost always contains a match somewhere, so random
    // recolouring can exhaust its attempts and throw on boards that
    // are perfectly playable (e.g. every crystal the same colour).
    // Instead assign colours cell by cell in row-major order,
    // avoiding any colour that would complete a triple with the two
    // cells to the left or above (fixed crystals keep their colour
    // and are taken into account; a triple completed by a fixed
    // crystal fails this attempt and the next one retries).
    const assigned = new Map<string, number>();
    for (const t of tiles) {
      if (!movableIds.has(t.id)) assigned.set(cellKey(t.row, t.col), t.color);
    }
    const sorted = [...movable].sort((a, b) => a.row - b.row || a.col - b.col);
    for (const t of sorted) {
      const banned = new Set<number>();
      const left1 = assigned.get(cellKey(t.row, t.col - 1));
      const left2 = assigned.get(cellKey(t.row, t.col - 2));
      if (left1 !== undefined && left1 === left2) banned.add(left1);
      const up1 = assigned.get(cellKey(t.row - 1, t.col));
      const up2 = assigned.get(cellKey(t.row - 2, t.col));
      if (up1 !== undefined && up1 === up2) banned.add(up1);
      const choices = Array.from({ length: paletteSize }, (_, i) => i).filter(
        (c) => !banned.has(c),
      );
      const color =
        choices.length > 0
          ? (choices[Math.floor(Math.random() * choices.length)] ?? randColor(paletteSize))
          : randColor(paletteSize);
      assigned.set(cellKey(t.row, t.col), color);
    }
    const next = tiles.map((t) => {
      const color = assigned.get(cellKey(t.row, t.col));
      return movableIds.has(t.id) && color !== undefined ? { ...t, color } : t;
    });
    if (findMatches(next).length > 0) continue;
    if (findMove(next, obstacles)) return next;
    const forcedFresh = forceValidMove(next, obstacles, paletteSize);
    if (forcedFresh) return forcedFresh;
  }
  // No playable board exists on this layout at all. Fail loudly rather
  // than return the original board, which may be dead or matching.
  throw new Error("Kunde inte blanda fram ett spelbart bräde: inga giltiga drag finns.");
}

export function goalsMet(
  level: LevelDef,
  progress: {
    collected: number[];
    flowersLeft: number;
    thornsLeft: number;
    frostLeft: number;
    keyCollected: boolean;
  },
): boolean {
  return level.goals.every((goal) => {
    switch (goal.type) {
      case "collect":
        return (progress.collected[goal.color] ?? 0) >= goal.count;
      case "flowers":
        return progress.flowersLeft <= 0;
      case "thorns":
        return progress.thornsLeft <= 0;
      case "frost":
        return progress.frostLeft <= 0;
      case "key":
        return progress.keyCollected;
    }
  });
}
