// raycast.js — the first-person renderer: DDA raycasting over the maze grid,
// textured corn walls, billboard sprites (farmer, corn cobs, knives, gate),
// dusk fog and the farmer's lantern glow.
// MAIZE RUN — first-person cornfield maze escape (make.fun turkey-run-game-01 v4).

import { CELL } from './maze.js';
import { clamp } from './utils.js';
import {
  makeCornTexture, makeGateTexture, makeFarmerSprite,
  makeCobSprite, makeKnifeSprite,
} from './art.js';

const FOV = (66 * Math.PI) / 180;
const PLANE = Math.tan(FOV / 2);

export class Raycaster {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = canvas.width;
    this.H = canvas.height;
    this.cornTex = makeCornTexture();
    this.gateTex = makeGateTexture();
    this.farmerTex = makeFarmerSprite();
    this.cobTex = makeCobSprite();
    this.knifeTex = makeKnifeSprite();
    this.zbuf = new Float32Array(this.W);
    this.cols = 320; // ray columns; each drawn 4px wide on the 1280 canvas
    this.colW = this.W / this.cols;
    // Pre-render the dusk sky + dirt floor as a background strip.
    this.bg = document.createElement('canvas');
    this.bg.width = this.W; this.bg.height = this.H;
    const g = this.bg.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, this.H / 2);
    sky.addColorStop(0, '#2b1d4e');
    sky.addColorStop(0.55, '#7a3a5e');
    sky.addColorStop(1, '#e07b39');
    g.fillStyle = sky;
    g.fillRect(0, 0, this.W, this.H / 2);
    // Low sun on the horizon.
    const sun = g.createRadialGradient(this.W * 0.72, this.H * 0.48, 4, this.W * 0.72, this.H * 0.48, 120);
    sun.addColorStop(0, 'rgba(255,190,90,0.95)');
    sun.addColorStop(0.35, 'rgba(255,140,50,0.5)');
    sun.addColorStop(1, 'rgba(255,140,50,0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, this.W, this.H / 2);
    const dirt = g.createLinearGradient(0, this.H / 2, 0, this.H);
    dirt.addColorStop(0, '#6b4a26');
    dirt.addColorStop(0.25, '#54401f');
    dirt.addColorStop(1, '#2e2110');
    g.fillStyle = dirt;
    g.fillRect(0, this.H / 2, this.W, this.H / 2);
  }

  // Cast one ray; returns { dist, side (0=vertical grid line, 1=horizontal),
  // texX (0..1 along the wall), cellX, cellY, gate (bool) } or null.
  cast(maze, px, py, angle) {
    const dirX = Math.cos(angle), dirY = Math.sin(angle);
    let mapX = Math.floor(px / CELL), mapY = Math.floor(py / CELL);
    const deltaX = Math.abs(CELL / (dirX || 1e-9));
    const deltaY = Math.abs(CELL / (dirY || 1e-9));
    let stepX, stepY, sideX, sideY;
    if (dirX < 0) { stepX = -1; sideX = (px - mapX * CELL) * deltaX / CELL; }
    else { stepX = 1; sideX = ((mapX + 1) * CELL - px) * deltaX / CELL; }
    if (dirY < 0) { stepY = -1; sideY = (py - mapY * CELL) * deltaY / CELL; }
    else { stepY = 1; sideY = ((mapY + 1) * CELL - py) * deltaY / CELL; }
    // Walk grid lines until we cross a wall. Guard against runaway rays.
    for (let i = 0; i < 64; i++) {
      let side;
      // A ray through a grid corner crosses both a vertical and a
      // horizontal line at once: check BOTH walls, or it leaks diagonally
      // through the corner where two walled cells meet.
      if (Math.abs(sideX - sideY) < 1e-6) {
        side = 0;
        const vBit = stepX > 0 ? 2 : 8;
        const hBit = stepY > 0 ? 4 : 1;
        const vHit = maze.hasWall(mapX, mapY, vBit);
        const hHit = maze.hasWall(mapX, mapY, hBit);
        if (vHit || hHit) {
          const dist = sideX;
          const hitY = py + dirY * dist;
          return { dist, side, texX: ((hitY % CELL) + CELL) % CELL / CELL, cellX: mapX + stepX, cellY: mapY, gate: false };
        }
        mapX += stepX; mapY += stepY;
        sideX += deltaX; sideY += deltaY;
        continue;
      }
      if (sideX < sideY) {
        side = 0;
        const nx = mapX + stepX;
        // Crossing the east/west edge of (mapX, mapY).
        const bit = stepX > 0 ? 2 : 8;
        const hit = maze.hasWall(mapX, mapY, bit);
        mapX = nx;
        if (hit || mapX < 0 || mapX >= maze.w) {
          const dist = sideX;
          const hitY = py + dirY * dist;
          return { dist, side, texX: ((hitY % CELL) + CELL) % CELL / CELL, cellX: mapX, cellY: mapY, gate: this._isGate(maze, mapX, mapY, side, stepX) };
        }
        sideX += deltaX;
      } else {
        side = 1;
        const ny = mapY + stepY;
        const bit = stepY > 0 ? 4 : 1;
        const hit = maze.hasWall(mapX, mapY, bit);
        mapY = ny;
        if (hit || mapY < 0 || mapY >= maze.h) {
          const dist = sideY;
          const hitX = px + dirX * dist;
          return { dist, side, texX: ((hitX % CELL) + CELL) % CELL / CELL, cellX: mapX, cellY: mapY, gate: this._isGate(maze, mapX, mapY, side, stepY) };
        }
        sideY += deltaY;
      }
    }
    return null;
  }

  // The gate is the north wall of the maze's far corner cell.
  _isGate(maze, cellX, cellY, side, step) {
    if (side !== 1 || step >= 0) return false;
    // We crossed a north edge into the cell above; the wall belongs to the
    // cell we just left (cellY is now the cell above, so the wall cell is
    // cellY + 1... careful: mapY was already incremented). Recompute: the
    // wall is the north edge of the cell at (cellX, cellY + 1) before the step.
    return cellX === maze.gate.x && cellY + 1 === maze.gate.y;
  }

  // Line of sight between two world points (for the farmer's vision).
  lineOfSight(maze, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const d = Math.hypot(dx, dy);
    const steps = Math.ceil(d / 8);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = ax + dx * t, y = ay + dy * t;
      const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
      // Sample the wall between the previous sample and this one by
      // checking whether the point sits inside a wall edge — instead, use
      // a raycast from a towards b and compare distances.
      void cx; void cy;
    }
    const ang = Math.atan2(dy, dx);
    const hit = this.cast(maze, ax, ay, ang);
    return !hit || hit.dist >= d - 6;
  }

  render(state) {
    const { maze, player, farmer, cobs, knives, gateOpen, time } = state;
    const g = this.ctx;
    g.drawImage(this.bg, 0, 0);
    const dirX = Math.cos(player.angle), dirY = Math.sin(player.angle);
    const planeX = -dirY * PLANE, planeY = dirX * PLANE;
    const horizon = this.H / 2;

    // --- Walls ---
    for (let col = 0; col < this.cols; col++) {
      const cameraX = (2 * col) / this.cols - 1;
      const rayX = dirX + planeX * cameraX;
      const rayY = dirY + planeY * cameraX;
      const angle = Math.atan2(rayY, rayX);
      const hit = this.cast(maze, player.x, player.y, angle);
      if (!hit) { this.zbuf[col] = 1e9; continue; }
      // Remove the fisheye: perpendicular distance.
      const perp = hit.dist * Math.cos(angle - player.angle);
      this.zbuf[col] = perp;
      const wallH = clamp((CELL / Math.max(24, perp)) * (this.H / 2) * 1.35, 4, this.H * 3);
      const top = horizon - wallH / 2 + (player.bob || 0);
      const tex = hit.gate ? this.gateTex : this.cornTex;
      const texCol = Math.floor(hit.texX * tex.width);
      // Dusk fog: nearer walls are brighter; far walls sink into violet.
      const shade = clamp(1.15 - perp / 620, 0.25, 1);
      const sx = col * this.colW;
      g.globalAlpha = 1;
      g.drawImage(tex, texCol, 0, 1, tex.height, sx, top, this.colW + 1, wallH);
      if (shade < 1) {
        g.fillStyle = `rgba(43,29,78,${(1 - shade) * 0.75})`;
        g.fillRect(sx, top, this.colW + 1, wallH);
      }
      // The open gate: when unlocked, the gate wall is a doorway — draw
      // the farmhouse oven glow spilling through the top half instead.
      if (hit.gate && gateOpen) {
        const glowH = wallH * 0.45;
        const grad = g.createLinearGradient(0, top, 0, top + glowH);
        grad.addColorStop(0, 'rgba(255,170,60,0.95)');
        grad.addColorStop(1, 'rgba(255,120,30,0.15)');
        g.fillStyle = grad;
        g.fillRect(sx, top, this.colW + 1, glowH);
      }
    }

    // --- Sprites, far to near ---
    const sprites = [];
    for (const cob of cobs) {
      if (!cob.taken) sprites.push({ x: cob.x, y: cob.y, tex: this.cobTex, h: 0.42, bob: Math.sin(time * 3 + cob.x) * 4 });
    }
    for (const k of knives) {
      sprites.push({ x: k.x, y: k.y, tex: this.knifeTex, h: 0.16, floor: true });
    }
    sprites.push({ x: farmer.x, y: farmer.y, tex: this.farmerTex, h: 1.15, farmer: true });
    sprites.sort((a, b) => {
      const da = (a.x - player.x) ** 2 + (a.y - player.y) ** 2;
      const db = (b.x - player.x) ** 2 + (b.y - player.y) ** 2;
      return db - da;
    });
    for (const s of sprites) this._drawSprite(g, s, state);

    // --- Lantern glow: the farmer's light bleeds through the dusk ---
    const fd = Math.hypot(farmer.x - player.x, farmer.y - player.y);
    if (fd < 520) {
      const rel = Math.atan2(farmer.y - player.y, farmer.x - player.x) - player.angle;
      const nx = ((rel + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      if (Math.abs(nx) < FOV * 0.9) {
        const sx = (0.5 + nx / FOV) * this.W;
        const r = 260 * (1 - fd / 560) + 60;
        const glow = g.createRadialGradient(sx, this.H * 0.52, 4, sx, this.H * 0.52, r);
        glow.addColorStop(0, `rgba(255,180,70,${0.28 * (1 - fd / 560)})`);
        glow.addColorStop(1, 'rgba(255,180,70,0)');
        g.fillStyle = glow;
        g.fillRect(0, 0, this.W, this.H);
      }
    }
    // Vignette: dusk closes in at the edges.
    const vig = g.createRadialGradient(this.W / 2, this.H / 2, this.H * 0.35, this.W / 2, this.H / 2, this.H * 0.85);
    vig.addColorStop(0, 'rgba(20,10,40,0)');
    vig.addColorStop(1, 'rgba(20,10,40,0.55)');
    g.fillStyle = vig;
    g.fillRect(0, 0, this.W, this.H);
  }

  _drawSprite(g, s, state) {
    const { player } = state;
    const dx = s.x - player.x, dy = s.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 12) return;
    const rel = Math.atan2(dy, dx) - player.angle;
    const nx = ((rel + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    if (Math.abs(nx) > FOV / 2 + 0.25) return;
    const screenX = (0.5 + nx / FOV) * this.W;
    const h = clamp((CELL * s.h / Math.max(24, dist)) * (this.H / 2) * 1.35, 4, this.H * 2);
    const w = h * (s.tex.width / s.tex.height);
    const horizon = this.H / 2 + (player.bob || 0);
    const bottom = s.floor ? horizon + h * 0.35 : horizon + h * 0.5;
    const top = bottom - h + (s.bob || 0) * (40 / Math.max(24, dist));
    // Draw in vertical strips, clipped by the wall z-buffer.
    const strips = 12;
    for (let i = 0; i < strips; i++) {
      const col = Math.floor(((screenX - w / 2 + (i / strips) * w) / this.W) * this.cols);
      if (col < 0 || col >= this.cols) continue;
      if (this.zbuf[col] < dist - 8) continue;
      const sx = screenX - w / 2 + (i / strips) * w;
      g.drawImage(
        s.tex, (i / strips) * s.tex.width, 0, s.tex.width / strips, s.tex.height,
        sx, top, w / strips + 1, h,
      );
    }
  }
}
