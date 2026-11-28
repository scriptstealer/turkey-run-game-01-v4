// maze.js — the cornfield: a deterministic perfect maze on a cell grid,
// plus corn-cob pickups, the locked exit gate, and the knife-trap corridors.
// MAIZE RUN — first-person cornfield maze escape (make.fun turkey-run-game-01 v4).
//
// Grid: W x H cells, each CELL world units wide. Cell (0,0) is the maze
// entrance (south-west corner); the farmhouse gate is at the far north-east
// cell. Walls are corn rows; open cells are the paths between them.

import { makeRng, shuffled } from './utils.js';

export const CELL = 64;
export const MAZE_W = 15;
export const MAZE_H = 15;
export const COB_COUNT = 6;

export class Maze {
  constructor(seed) {
    this.w = MAZE_W;
    this.h = MAZE_H;
    this.seed = seed;
    // walls[x][y] bitmask: 1 north, 2 east, 4 south, 8 west. Start all closed.
    this.walls = [];
    for (let y = 0; y < this.h; y++) {
      this.walls.push(new Array(this.w).fill(15));
    }
    this.carve(seed);
    this.start = { x: 0, y: this.h - 1 }; // south-west corner
    this.gate = { x: this.w - 1, y: 0 }; // north-east corner, by the farmhouse
    this.cobs = this.placeCobs(seed);
    this.knives = this.placeKnives(seed);
  }

  // Recursive-backtracker carve; deterministic per seed.
  carve(seed) {
    const rng = makeRng(seed * 7919 + 13);
    const seen = [];
    for (let y = 0; y < this.h; y++) seen.push(new Array(this.w).fill(false));
    const dirs = [
      { dx: 0, dy: -1, bit: 1, opp: 4 },
      { dx: 1, dy: 0, bit: 2, opp: 8 },
      { dx: 0, dy: 1, bit: 4, opp: 1 },
      { dx: -1, dy: 0, bit: 8, opp: 2 },
    ];
    const stack = [{ x: 0, y: this.h - 1 }];
    seen[this.h - 1][0] = true;
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const options = shuffled(dirs, rng).filter((d) => {
        const nx = cur.x + d.dx, ny = cur.y + d.dy;
        return nx >= 0 && nx < this.w && ny >= 0 && ny < this.h && !seen[ny][nx];
      });
      if (!options.length) { stack.pop(); continue; }
      const d = options[0];
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      this.walls[cur.y][cur.x] &= ~d.bit;
      this.walls[ny][nx] &= ~d.opp;
      seen[ny][nx] = true;
      stack.push({ x: nx, y: ny });
    }
  }

  // Is there a wall on the given side of cell (x, y)? bit 1=N 2=E 4=S 8=W.
  hasWall(x, y, bit) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return true;
    return (this.walls[y][x] & bit) !== 0;
  }

  // Open neighbours of a cell (for BFS pathing).
  neighbours(x, y) {
    const out = [];
    if (!this.hasWall(x, y, 1)) out.push({ x, y: y - 1 });
    if (!this.hasWall(x, y, 2)) out.push({ x: x + 1, y });
    if (!this.hasWall(x, y, 4)) out.push({ x, y: y + 1 });
    if (!this.hasWall(x, y, 8)) out.push({ x: x - 1, y });
    return out;
  }

  // Breadth-first shortest path between two cells. Returns cell list or [].
  bfs(from, to) {
    const key = (x, y) => y * this.w + x;
    const prev = new Map();
    const queue = [from];
    prev.set(key(from.x, from.y), null);
    while (queue.length) {
      const cur = queue.shift();
      if (cur.x === to.x && cur.y === to.y) {
        const path = [];
        let node = cur;
        while (node) { path.unshift(node); node = prev.get(key(node.x, node.y)); }
        return path;
      }
      for (const n of this.neighbours(cur.x, cur.y)) {
        const k = key(n.x, n.y);
        if (!prev.has(k)) { prev.set(k, cur); queue.push(n); }
      }
    }
    return [];
  }

  // Breadth-first distances from a cell to every reachable cell.
  bfsDistances(from) {
    const key = (x, y) => y * this.w + x;
    const distMap = new Map([[key(from.x, from.y), 0]]);
    const queue = [from];
    while (queue.length) {
      const cur = queue.shift();
      const d = distMap.get(key(cur.x, cur.y));
      for (const n of this.neighbours(cur.x, cur.y)) {
        const k = key(n.x, n.y);
        if (!distMap.has(k)) { distMap.set(k, d + 1); queue.push(n); }
      }
    }
    return distMap;
  }

  // Distance (in cells) between two cells along the maze.
  bfsDist(from, to) {
    return this.bfs(from, to).length - 1;
  }

  cellCenter(cx, cy) {
    return { x: (cx + 0.5) * CELL, y: (cy + 0.5) * CELL };
  }

  worldToCell(wx, wy) {
    return { x: Math.floor(wx / CELL), y: Math.floor(wy / CELL) };
  }

  // Place the golden corn cobs: corridor/junction cells (2+ open neighbours)
  // at a progressive trail of maze distances from the start (~15, 30, 45,
  // 60, 75, 90 cells), so the nearest is a short walk and each next one a
  // reasonable hop — never a marathon back across the maze after a catch.
  // Cobs sit where you can always run on, never at a dead end: a dead end
  // is a trap when the farmer follows you into it.
  placeCobs(seed) {
    const distMap = this.bfsDistances(this.start);
    const key = (x, y) => y * this.w + x;
    const cells = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if ((x === this.start.x && y === this.start.y) ||
            (x === this.gate.x && y === this.gate.y)) continue;
        const d = distMap.get(key(x, y));
        if (d === undefined) continue;
        cells.push({ x, y, open: this.neighbours(x, y).length, dist: d });
      }
    }
    const targets = [15, 30, 45, 60, 75, 90];
    const picked = [];
    for (const t of targets) {
      // Prefer a junction/corridor cell near the target distance, at least
      // 10 cells from any cob already picked.
      const cands = cells
        .filter((c) => !picked.some((p) => Math.abs(p.dist - c.dist) < 10 || (p.cx === c.x && p.cy === c.y)))
        .map((c) => ({ ...c, gap: Math.abs(c.dist - t) }))
        .sort((a, b) => {
          const aOpen = a.open >= 2 ? 0 : 1, bOpen = b.open >= 2 ? 0 : 1;
          if (aOpen !== bOpen) return aOpen - bOpen;
          return a.gap - b.gap;
        });
      if (!cands.length) continue;
      const best = cands[0];
      const p = this.cellCenter(best.x, best.y);
      picked.push({ cx: best.x, cy: best.y, x: p.x, y: p.y, taken: false, dist: best.dist });
    }
    // If the maze is too small for all six targets, fill up with the
    // farthest remaining open cells.
    if (picked.length < COB_COUNT) {
      const rest = cells
        .filter((c) => !picked.some((p) => p.cx === c.x && p.cy === c.y))
        .sort((a, b) => (b.open >= 2 ? 1 : 0) - (a.open >= 2 ? 1 : 0) || b.dist - a.dist);
      for (const c of rest) {
        if (picked.length >= COB_COUNT) break;
        const p = this.cellCenter(c.x, c.y);
        picked.push({ cx: c.x, cy: c.y, x: p.x, y: p.y, taken: false, dist: c.dist });
      }
    }
    return picked.slice(0, COB_COUNT);
  }

  // Carving-knife traps: a knife slides back and forth along a straight
  // corridor of 3+ open cells. Picked from long straight runs, away from
  // the start cell so the opening seconds are safe.
  placeKnives(seed) {
    const rng = makeRng(seed * 31 + 101);
    const runs = [];
    // Horizontal runs.
    for (let y = 0; y < this.h; y++) {
      let x = 0;
      while (x < this.w) {
        let x2 = x;
        while (x2 + 1 < this.w && !this.hasWall(x2, y, 2)) x2++;
        if (x2 - x + 1 >= 3) runs.push({ x0: x, y0: y, x1: x2, y1: y, horiz: true });
        x = x2 + 1;
      }
    }
    // Vertical runs.
    for (let x = 0; x < this.w; x++) {
      let y = 0;
      while (y < this.h) {
        let y2 = y;
        while (y2 + 1 < this.h && !this.hasWall(x, y2, 4)) y2++;
        if (y2 - y + 1 >= 3) runs.push({ x0: x, y0: y, x1: x, y1: y2, horiz: false });
        y = y2 + 1;
      }
    }
    const start = this.start;
    const safe = runs.filter((r) => {
      const d0 = Math.abs(r.x0 - start.x) + Math.abs(r.y0 - start.y);
      const d1 = Math.abs(r.x1 - start.x) + Math.abs(r.y1 - start.y);
      if (Math.min(d0, d1) < 4) return false;
      // Never slide a knife through a cob's cell: the pickup must be safe.
      for (const cob of this.cobs) {
        if (r.horiz) {
          if (cob.cy === r.y0 && cob.cx >= r.x0 && cob.cx <= r.x1) return false;
        } else if (cob.cx === r.x0 && cob.cy >= r.y0 && cob.cy <= r.y1) return false;
      }
      return true;
    });
    const picked = shuffled(safe, rng).slice(0, 3);
    const knives = picked.map((r, i) => ({
      id: i,
      horiz: r.horiz,
      x0: (r.x0 + 0.5) * CELL,
      y0: (r.y0 + 0.5) * CELL,
      x1: (r.x1 + 0.5) * CELL,
      y1: (r.y1 + 0.5) * CELL,
      // Phase so the three knives are out of sync.
      phase: (i * 2.1) + rng() * 0.6,
      speed: 0.25 + rng() * 0.1, // slow, readable sweeps
      t: 0,
      x: 0, y: 0,
    }));
    // Every cell a knife slides through, for the autopilot's dodge: a
    // cell on a knife run is never a safe place to wait.
    this.knifeCells = new Set();
    for (const k of knives) {
      const c0 = this.worldToCell(k.x0, k.y0);
      const c1 = this.worldToCell(k.x1, k.y1);
      for (let cx = Math.min(c0.x, c1.x); cx <= Math.max(c0.x, c1.x); cx++) {
        for (let cy = Math.min(c0.y, c1.y); cy <= Math.max(c0.y, c1.y); cy++) {
          this.knifeCells.add(cy * this.w + cx);
        }
      }
    }
    return knives;
  }
}
