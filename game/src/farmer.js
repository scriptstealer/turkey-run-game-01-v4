// farmer.js — the farmer with his lantern and carving knife.
// Patrols the maze on BFS paths, hears the turkey's gobble, chases on
// sight (line of sight + range), searches the last place you were seen,
// and gives up after losing you for a while. His lantern glow and heavy
// footsteps warn you before you see him.
// MAIZE RUN — first-person cornfield maze escape (make.fun turkey-run-game-01 v4).

import { CELL } from './maze.js';
import { clamp, angNorm, dist } from './utils.js';

export const FARMER_PATROL_SPEED = 118;
export const FARMER_CHASE_SPEED = 175;
export const FARMER_SIGHT = 230;
export const FARMER_CATCH_DIST = 30;

export class Farmer {
  constructor(maze, rng) {
    this.maze = maze;
    this.rng = rng;
    this.reset();
  }

  reset() {
    // Start at the maze centre, far from the player's entrance — the
    // opening seconds belong to the player, not to an ambush.
    const c = this.maze.cellCenter(Math.floor(this.maze.w / 2), Math.floor(this.maze.h / 2));
    this.x = c.x; this.y = c.y;
    this.angle = 0;
    this.state = 'patrol'; // patrol | chase | search
    this.path = [];
    this.pathIdx = 0;
    this.repathTimer = 0;
    this.lastSeen = null;
    this.loseTimer = 0;
    this.searchTimer = 0;
    this.stepTimer = 0;
    this.grace = 6; // seconds at the start of a run when he cannot hunt
    this.pickPatrolTarget();
  }

  cell() {
    return this.maze.worldToCell(this.x, this.y);
  }

  pickPatrolTarget() {
    const m = this.maze;
    // Patrol the heart of the maze, not the far edges: the farmer guards
    // the farmhouse approaches, and the outer rows are the turkey's to
    // sneak through. He still chases anywhere he sees or hears you.
    let tx, ty, tries = 0;
    do {
      tx = 3 + Math.floor(this.rng() * (m.w - 6));
      ty = 3 + Math.floor(this.rng() * (m.h - 6));
      tries++;
    } while (tries < 40 && m.bfsDist(this.cell(), { x: tx, y: ty }) < 6);
    this.path = m.bfs(this.cell(), { x: tx, y: ty });
    this.pathIdx = 1;
  }

  // Follow the current BFS path at the given speed (world units / second).
  followPath(dt, speed) {
    if (this.pathIdx >= this.path.length) return true;
    const target = this.maze.cellCenter(this.path[this.pathIdx].x, this.path[this.pathIdx].y);
    const dx = target.x - this.x, dy = target.y - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) { this.pathIdx++; return this.pathIdx >= this.path.length; }
    const step = Math.min(d, speed * dt);
    this.x += (dx / d) * step;
    this.y += (dy / d) * step;
    this.angle = Math.atan2(dy, dx);
    return false;
  }

  canSee(maze, ray, px, py) {
    const d = dist(this.x, this.y, px, py);
    if (d > FARMER_SIGHT) return false;
    return ray.lineOfSight(maze, this.x, this.y, px, py);
  }

  update(dt, maze, ray, player, sound, onCaught) {
    if (this.grace > 0) this.grace -= dt;
    const d = dist(this.x, this.y, player.x, player.y);
    const sees = this.grace <= 0 && this.canSee(maze, ray, player.x, player.y);
    const heard = this.grace <= 0 && player.noisy && d < 170; // sprinting / gobbling carries

    if (sees || heard) {
      this.lastSeen = { x: player.x, y: player.y };
      this.loseTimer = 0;
      if (this.state !== 'chase') {
        this.state = 'chase';
        this.path = maze.bfs(this.cell(), maze.worldToCell(player.x, player.y));
        this.pathIdx = 1;
        this.repathTimer = 0; // chase repaths on its own clock, not the patrol's
      }
    }

    if (this.state === 'patrol') {
      this.repathTimer -= dt;
      if (this.followPath(dt, FARMER_PATROL_SPEED) || this.repathTimer <= 0) {
        this.pickPatrolTarget();
        this.repathTimer = 6 + this.rng() * 4;
      }
    } else if (this.state === 'chase') {
      // Re-path to the player often while chasing — and at once when the
      // current path runs out, or the farmer freezes mid-chase.
      this.repathTimer -= dt;
      if (this.repathTimer <= 0 || this.pathIdx >= this.path.length) {
        this.repathTimer = 0.4;
        this.path = maze.bfs(this.cell(), maze.worldToCell(player.x, player.y));
        this.pathIdx = 1;
      }
      this.followPath(dt, FARMER_CHASE_SPEED);
      if (!sees && !heard) {
        this.loseTimer += dt;
        if (this.loseTimer > 2.0) {
          this.state = 'search';
          this.searchTimer = 5;
          this.path = maze.bfs(this.cell(), maze.worldToCell(this.lastSeen.x, this.lastSeen.y));
          this.pathIdx = 1;
        }
      } else {
        this.loseTimer = 0;
      }
    } else if (this.state === 'search') {
      this.searchTimer -= dt;
      if (this.followPath(dt, FARMER_PATROL_SPEED * 1.25)) {
        // Reached the last-seen spot: look around, then give up.
        this.angle += dt * 2.2;
        if (this.searchTimer <= 0) {
          this.state = 'patrol';
          this.pickPatrolTarget();
        }
      }
    }

    // Heavy footsteps: louder the closer he is.
    this.stepTimer -= dt;
    if (this.stepTimer <= 0) {
      const speed = this.state === 'chase' ? FARMER_CHASE_SPEED : FARMER_PATROL_SPEED;
      this.stepTimer = clamp(34 / speed, 0.28, 0.8);
      if (d < 420) sound.farmerStep(clamp(1 - d / 420, 0, 1));
    }
    // Heartbeat when he is hunting you.
    if (this.state === 'chase' && d < 340) sound.heartbeat(dt);

    if (d < FARMER_CATCH_DIST) onCaught();
  }
}
