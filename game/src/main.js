// main.js — game loop, states, player movement, pickups, gate, knife traps,
// autopilot playtest (?autopilot=1) and screenshot staging (?shot=...).
// MAIZE RUN — first-person cornfield maze escape (make.fun turkey-run-game-01 v4).
//
// States: title → playing ⇄ paused → caught → playing … → escaped.
// Deterministic: ?seed=N fixes the maze. ?shot=start|play|danger|end stages
// a scene. ?autopilot=1 plays itself and writes the result into #result.

import { Maze, CELL, COB_COUNT } from './maze.js';
import { Raycaster } from './raycast.js';
import { Farmer, FARMER_CATCH_DIST } from './farmer.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { makeRng, clamp, angNorm, dist } from './utils.js';

const WALK_SPEED = 210;
const SPRINT_SPEED = 282;
const TURN_SPEED = 2.9; // rad/s with arrow keys
const MOUSE_SENS = 0.0026;
const PLAYER_R = 14;
const DINNER_SECONDS = 300;

const canvas = document.getElementById('game');
const resultEl = document.getElementById('result');
const params = new URLSearchParams(location.search);

class Game {
  constructor() {
    this.seed = parseInt(params.get('seed') || '1', 10) || 1;
    this.rng = makeRng(this.seed);
    this.maze = new Maze(this.seed);
    this.ray = new Raycaster(canvas);
    this.hud = new Hud(canvas);
    this.input = new Input(canvas);
    this.sound = new Sound();
    this.input.onFirstGesture = () => this.sound.ensure();
    this.farmer = new Farmer(this.maze, makeRng(this.seed * 17 + 5));
    this.autopilot = params.get('autopilot') === '1';
    this.shot = params.get('shot') || '';
    this.state = 'title';
    this.score = 0;
    this.lives = 3;
    this.cobsGot = 0;
    this.timeLeft = DINNER_SECONDS;
    this.elapsed = 0;
    this.timeBonus = 0;
    this.gateOpen = false;
    this.walkCycle = 0;
    this.stepTimer = 0;
    this.player = { x: 0, y: 0, angle: 0, bob: 0, noisy: false };
    this.autoPath = [];
    this.autoIdx = 0;
    this.autoRepath = 0;
    this.finished = false;
    this.last = performance.now();
    this.resetRun();
    this.stageShot();
    if (this.autopilot) this.startGame();
    requestAnimationFrame((t) => this.frame(t));
  }

  resetRun() {
    const s = this.maze.cellCenter(this.maze.start.x, this.maze.start.y);
    this.player.x = s.x; this.player.y = s.y;
    // Face into the maze: north (towards decreasing y) to start.
    this.player.angle = -Math.PI / 2;
    this.player.noisy = false;
    this.farmer.reset();
    for (const cob of this.maze.cobs) cob.taken = false;
    this.score = 0; this.lives = 3; this.cobsGot = 0;
    this.timeLeft = DINNER_SECONDS; this.elapsed = 0; this.timeBonus = 0;
    this.gateOpen = false;
    this.finished = false;
    this.autoPath = []; this.autoIdx = 0;
    this.fleeing = false;
    // Checkpoint: where a catch sends you back to — the maze entrance at
    // first, then the last corn cob you grabbed. A catch costs a life and
    // a short retreat, not the whole trek back across the maze.
    const sc = this.maze.cellCenter(this.maze.start.x, this.maze.start.y);
    this.checkpoint = { x: sc.x, y: sc.y };
  }

  startGame() {
    this.state = 'playing';
    this.input.clear();
  }

  // -- screenshot staging ------------------------------------------------
  stageShot() {
    if (!this.shot) return;
    if (this.shot === 'start') { this.state = 'title'; return; }
    if (this.shot === 'end') {
      this.state = 'escaped';
      this.score = 2140; this.elapsed = 96; this.timeBonus = 640;
      this.cobsGot = COB_COUNT;
      this.report();
      return;
    }
    // play / danger: first-person view down a straight corridor, the
    // farmer's lantern ahead of you. The scene is FROZEN for the
    // screenshot: without it the farmer patrols away (play) or catches
    // you (danger) before the shutter.
    const run = this.longestRun();
    if (!run) { this.state = 'playing'; return; }
    this.frozen = true;
    const mid = Math.floor(run.cells.length / 2);
    const pCell = run.cells[0];
    const fCell = run.cells[Math.min(run.cells.length - 1, mid + 1)];
    const p = this.maze.cellCenter(pCell.x, pCell.y);
    const f = this.maze.cellCenter(fCell.x, fCell.y);
    this.player.x = p.x; this.player.y = p.y;
    this.player.angle = Math.atan2(f.y - p.y, f.x - p.x);
    this.farmer.x = f.x; this.farmer.y = f.y;
    this.farmer.state = this.shot === 'danger' ? 'chase' : 'patrol';
    this.state = 'playing';
    this.cobsGot = 2;
    this.score = 300;
    for (let i = 0; i < 2; i++) this.maze.cobs[i].taken = true;
    if (this.shot === 'danger') {
      this.lives = 1;
      this.timeLeft = 45;
      // Farmer one cell away, lantern blazing.
      const near = run.cells[Math.min(run.cells.length - 1, 1)];
      const np = this.maze.cellCenter(near.x, near.y);
      this.farmer.x = np.x; this.farmer.y = np.y;
    }
  }

  // The longest straight open run in the maze (for staged screenshots).
  longestRun() {
    const m = this.maze;
    let best = null;
    for (let y = 0; y < m.h; y++) {
      let x = 0;
      while (x < m.w) {
        let x2 = x;
        while (x2 + 1 < m.w && !m.hasWall(x2, y, 2)) x2++;
        if (x2 - x + 1 >= 4) {
          const cells = [];
          for (let cx = x; cx <= x2; cx++) cells.push({ x: cx, y });
          if (!best || cells.length > best.cells.length) best = { cells };
        }
        x = x2 + 1;
      }
    }
    for (let x = 0; x < m.w; x++) {
      let y = 0;
      while (y < m.h) {
        let y2 = y;
        while (y2 + 1 < m.h && !m.hasWall(x, y2, 4)) y2++;
        if (y2 - y + 1 >= 4) {
          const cells = [];
          for (let cy = y; cy <= y2; cy++) cells.push({ x, y: cy });
          if (!best || cells.length > best.cells.length) best = { cells };
        }
        y = y2 + 1;
      }
    }
    return best;
  }

  // -- per-frame ----------------------------------------------------------
  frame(now) {
    const dt = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    if (this.state === 'playing') this.update(dt);
    this.render();
    requestAnimationFrame((t) => this.frame(t));
  }

  update(dt) {
    if (this.frozen) return; // staged screenshot scene: hold the pose
    this.elapsed += dt;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.lives = 0;
      this.state = 'caught';
      this.sound.caught();
      this.report();
      return;
    }
    // Mouse look.
    this.player.angle += this.input.takeLook() * MOUSE_SENS;
    // Arrow-key turning.
    if (this.input.down('arrowleft')) this.player.angle -= TURN_SPEED * dt;
    if (this.input.down('arrowright')) this.player.angle += TURN_SPEED * dt;

    if (this.autopilot) this.autopilotMove(dt);
    else this.humanMove(dt);

    // Knife traps slide along their corridors.
    for (const k of this.maze.knives) {
      const s = (Math.sin(k.phase + this.elapsed * k.speed * 2) + 1) / 2;
      k.x = k.x0 + (k.x1 - k.x0) * s;
      k.y = k.y0 + (k.y1 - k.y0) * s;
      if (dist(this.player.x, this.player.y, k.x, k.y) < 20) {
        this.onCaught('knife');
        return;
      }
      if (dist(this.player.x, this.player.y, k.x, k.y) < 90) {
        this.whizzTimer = (this.whizzTimer || 0) - dt;
        if (this.whizzTimer <= 0) { this.whizzTimer = 0.5; this.sound.knifeWhizz(); }
      }
    }

    // Corn pickup.
    for (const cob of this.maze.cobs) {
      if (!cob.taken && dist(this.player.x, this.player.y, cob.x, cob.y) < 26) {
        cob.taken = true;
        this.cobsGot++;
        this.score += 150;
        this.sound.pickup();
        // Checkpoint: a catch now sends you back here, not to the entrance.
        this.checkpoint = { x: cob.x, y: cob.y };
        if (this.cobsGot >= COB_COUNT) {
          this.gateOpen = true;
          this.sound.gateCreak();
        }
      }
    }

    // The gate: the north edge of the farmhouse cell. Walk through it
    // once it is unlocked and you are out of the corn for good.
    const pc = this.maze.worldToCell(this.player.x, this.player.y);
    if (pc.x === this.maze.gate.x && pc.y === this.maze.gate.y) {
      if (this.gateOpen && this.player.y - PLAYER_R < this.maze.gate.y * CELL) {
        this.escape();
        return;
      }
    }

    // The farmer hunts.
    this.farmer.update(dt, this.maze, this.ray, this.player, this.sound, () => this.onCaught('farmer'));

    if (this.input.down('p') || this.input.down('escape')) {
      this.state = 'paused';
      this.input.clear();
    }
  }

  // Move the player, blocked by corn walls. Axis-separated so you slide
  // along a wall instead of sticking to it.
  tryMove(dx, dy) {
    const p = this.player;
    const m = this.maze;
    const nx = p.x + dx;
    const cell = m.worldToCell(p.x, p.y);
    const ncellX = m.worldToCell(nx, p.y);
    if (ncellX.x !== cell.x) {
      const bit = ncellX.x > cell.x ? 2 : 8;
      if (!m.hasWall(cell.x, cell.y, bit)) p.x = nx;
    } else p.x = nx;
    const ny = p.y + dy;
    const cell2 = m.worldToCell(p.x, p.y);
    const ncellY = m.worldToCell(p.x, ny);
    if (ncellY.y !== cell2.y) {
      const bit = ncellY.y > cell2.y ? 4 : 1;
      // The gate wall never blocks once the gate is open.
      const isGate = cell2.x === m.gate.x && cell2.y === m.gate.y && bit === 1;
      if (!m.hasWall(cell2.x, cell2.y, bit) || (isGate && this.gateOpen)) p.y = ny;
    } else p.y = ny;
  }

  humanMove(dt) {
    const p = this.player;
    let fx = 0, fy = 0;
    const sin = Math.sin(p.angle), cos = Math.cos(p.angle);
    if (this.input.down('w') || this.input.down('arrowup')) { fx += cos; fy += sin; }
    if (this.input.down('s') || this.input.down('arrowdown')) { fx -= cos; fy -= sin; }
    if (this.input.down('a')) { fx += sin; fy -= cos; }
    if (this.input.down('d')) { fx -= sin; fy += cos; }
    const len = Math.hypot(fx, fy);
    const sprint = this.input.down('shift');
    if (len > 0) {
      const speed = sprint ? SPRINT_SPEED : WALK_SPEED;
      this.tryMove((fx / len) * speed * dt, (fy / len) * speed * dt);
      p.noisy = sprint;
      this.walkCycle += dt * (sprint ? 11 : 8);
      p.bob = Math.sin(this.walkCycle) * 3;
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = sprint ? 0.28 : 0.38;
        this.sound.step();
      }
    } else {
      p.noisy = false;
      p.bob *= 0.85;
    }
  }

  // Steer the autopilot toward a world point: turn in place until aligned,
  // then walk. Returns true while still travelling.
  steerTo(dt, tx, ty, speed) {
    const p = this.player;
    const dx = tx - p.x, dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 24) return false;
    const want = Math.atan2(dy, dx);
    const diff = angNorm(want - p.angle);
    // Turn rate 20 rad/s: even at full sprint the turn radius (282/20 ≈ 14)
    // stays inside the 24-unit capture radius, so the bot never orbits.
    p.angle += clamp(diff, -20 * dt, 20 * dt);
    // Keep moving through corners instead of stopping to turn: the speed
    // only eases off while the heading is still far from the waypoint.
    const ad = Math.abs(diff);
    if (ad < 1.4) {
      const s = speed * (ad < 0.4 ? 1 : 1 - (ad - 0.4) * 0.4);
      p.noisy = s > WALK_SPEED;
      this.tryMove(Math.cos(p.angle) * s * dt, Math.sin(p.angle) * s * dt);
      this.walkCycle += dt * (s > WALK_SPEED ? 11 : 8);
      p.bob = Math.sin(this.walkCycle) * 3;
    }
    return true;
  }

  // -- autopilot ----------------------------------------------------------
  autopilotMove(dt) {
    const p = this.player;
    const m = this.maze;
    const f = this.farmer;
    const fd = dist(p.x, p.y, f.x, f.y);

    // Knife runs: look ahead along the current path. If the path ahead
    // crosses a knife run, only enter it when every run cell ahead is
    // clear of blades (>= 60 away), and then sprint straight through.
    // Waiting per-cell ping-pongs forever: the blade keeps coming back
    // while you dither on the edge of its run.
    const pCell = m.worldToCell(p.x, p.y);
    const pKey = pCell.y * m.w + pCell.x;
    const onRun = m.knifeCells.has(pKey);
    const huntingNow = f.state === 'chase' && fd < 300;
    // Only the NEXT cell matters: the blade is always near SOME cell of
    // its run (it slides along it), so demanding the whole run clear
    // waits forever. And the wait is measured in swing-fractions, not
    // world units: a blade at the middle of a short run is never more
    // than half the run from that cell in units, so a unit threshold
    // either waits forever or lets you walk into the blade. Cross only
    // while the blade is parked at an end of its swing (fraction < 0.2
    // or > 0.8) — there it is nearly still and far from every cell of
    // the run, so a sprint straight through makes it.
    const runAhead = [];
    const nxt = this.autoPath[this.autoIdx];
    if (nxt && m.knifeCells.has(nxt.y * m.w + nxt.x)) runAhead.push(nxt);
    let bladeNear = false;
    if (runAhead.length && !huntingNow) {
      for (const w of runAhead) {
        const wc = m.cellCenter(w.x, w.y);
        for (const k of m.knives) {
          const onThisRun = k.horiz
            ? (wc.y === k.y0 && wc.x >= Math.min(k.x0, k.x1) && wc.x <= Math.max(k.x0, k.x1))
            : (wc.x === k.x0 && wc.y >= Math.min(k.y0, k.y1) && wc.y <= Math.max(k.y0, k.y1));
          if (!onThisRun) continue;
          const s = k.horiz ? (k.x - k.x0) / (k.x1 - k.x0) : (k.y - k.y0) / (k.y1 - k.y0);
          if (s > 0.2 && s < 0.8) { bladeNear = true; break; }
        }
        if (bladeNear) break;
      }
      if (bladeNear) return; // wait before entering the run
    }
    // Standing ON a run and a blade is about to hit: step off it to the
    // nearest cell no knife ever slides through.
    if (onRun) {
      for (const k of m.knives) {
        if (dist(p.x, p.y, k.x, k.y) < 45) {
          const cur = m.worldToCell(p.x, p.y);
          const key = (x, y) => y * m.w + x;
          const seen = new Map([[key(cur.x, cur.y), 0]]);
          const queue = [cur];
          let safe = null;
          while (queue.length && !safe) {
            const c = queue.shift();
            if (!m.knifeCells.has(key(c.x, c.y))) { safe = c; break; }
            if (seen.get(key(c.x, c.y)) >= 4) continue;
            for (const n of m.neighbours(c.x, c.y)) {
              const kk = key(n.x, n.y);
              if (!seen.has(kk)) { seen.set(kk, seen.get(key(c.x, c.y)) + 1); queue.push(n); }
            }
          }
          if (safe) {
            const sc = m.cellCenter(safe.x, safe.y);
            this.steerTo(dt, sc.x, sc.y, WALK_SPEED);
          }
          return;
        }
      }
    }

    this.autoRepath -= dt;

    // All corn collected and standing in the farmhouse cell: run north
    // straight through the open gate. (The goal is the exit beyond the
    // gate, not the gate cell itself — stopping in the cell never escapes.)
    const curCell = m.worldToCell(p.x, p.y);
    if (this.gateOpen && curCell.x === m.gate.x && curCell.y === m.gate.y) {
      const gc = m.cellCenter(m.gate.x, m.gate.y);
      this.steerTo(dt, gc.x, -48, SPRINT_SPEED);
      return;
    }

    // Flee: while the farmer hunts and is close, run a sustained escape
    // route — the cell up to 5 steps away that is farthest from him — at
    // full sprint, and do not turn back toward the corn until he is far.
    const hunting = f.state === 'chase';
    if ((hunting && fd < 300) || fd < 110) this.fleeing = true;
    if (this.fleeing && fd > 330) this.fleeing = false;
    if (this.fleeing) {
      // Commit to one long escape route: repath only when the route is
      // done, so the bot never flip-flops between two directions while
      // the farmer runs straight at it.
      if (this.autoIdx >= this.autoPath.length) {
        this.autoRepath = 999;
        const cur = m.worldToCell(p.x, p.y);
        // Escape to the cell the FARMER must walk farthest to reach (maze
        // distance from his cell), among cells within 10 steps of us —
        // running to the far end of a corridor the farmer must then
        // retrace, not to a dead end beside him.
        const fCell = m.worldToCell(f.x, f.y);
        const fDist = m.bfsDistances(fCell);
        const key = (x, y) => y * m.w + x;
        const seen = new Map([[key(cur.x, cur.y), 0]]);
        const queue = [cur];
        let best = null, bestScore = -1, bestDepth = -1;
        while (queue.length) {
          const c = queue.shift();
          const depth = seen.get(key(c.x, c.y));
          const score = fDist.get(key(c.x, c.y)) ?? 0;
          // Only a real run counts: at least 3 steps away, so the bot
          // never "flees" by standing still in the cell it is already in
          // while the farmer walks up to it.
          if (depth >= 3 && (score > bestScore || (score === bestScore && depth > bestDepth))) {
            bestScore = score; bestDepth = depth; best = c;
          }
          if (depth >= 10) continue;
          for (const n of m.neighbours(c.x, c.y)) {
            const k = key(n.x, n.y);
            if (!seen.has(k)) { seen.set(k, depth + 1); queue.push(n); }
          }
        }
        if (!best) {
          // No 3-step escape: run to the neighbour farthest from the
          // farmer (Euclidean) — moving beats standing still.
          let bd = -1;
          for (const n of m.neighbours(cur.x, cur.y)) {
            const cc = m.cellCenter(n.x, n.y);
            const d = dist(cc.x, cc.y, f.x, f.y);
            if (d > bd) { bd = d; best = n; }
          }
          best = best || cur;
        }
        this.autoPath = m.bfs(cur, best);
        this.autoIdx = 1;
      }
      if (this.autoIdx < this.autoPath.length) {
        const wp = m.cellCenter(this.autoPath[this.autoIdx].x, this.autoPath[this.autoIdx].y);
        if (Math.hypot(wp.x - p.x, wp.y - p.y) < 24) this.autoIdx++;
        else this.steerTo(dt, wp.x, wp.y, SPRINT_SPEED);
      }
      return;
    }

    if (this.autoRepath <= 0 || this.autoIdx >= this.autoPath.length) {
      this.autoRepath = 0.8;
      const cur = m.worldToCell(p.x, p.y);
      const remaining = m.cobs.filter((c) => !c.taken);
      let target;
      if (remaining.length) {
        remaining.sort((a, b) => m.bfsDist(cur, { x: a.cx, y: a.cy }) - m.bfsDist(cur, { x: b.cx, y: b.cy }));
        target = { x: remaining[0].cx, y: remaining[0].cy };
      } else {
        target = { x: m.gate.x, y: m.gate.y };
      }
      this.autoPath = m.bfs(cur, target);
      this.autoIdx = 1;
    }

    if (this.autoIdx >= this.autoPath.length) return;
    const wp = m.cellCenter(this.autoPath[this.autoIdx].x, this.autoPath[this.autoIdx].y);
    const dx = wp.x - p.x, dy = wp.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 24) { this.autoIdx++; return; }

    // Slow down close to the waypoint so the turn radius stays smaller
    // than the capture radius (otherwise the bot orbits it forever) —
    // except while sprinting through a knife run, where slowing down
    // mid-crossing is how the blade catches you.
    const nextWp = this.autoPath[this.autoIdx];
    const crossingKnife = nextWp && m.knifeCells.has(nextWp.y * m.w + nextWp.x);
    const sprint = d > 60 && (f.state === 'chase' || crossingKnife);
    const speed = crossingKnife ? SPRINT_SPEED : d < 48 ? 170 : sprint ? SPRINT_SPEED : WALK_SPEED;
    this.steerTo(dt, wp.x, wp.y, speed);
  }

  onCaught(cause) {
    this.lastCause = cause;
    this.lives--;
    this.sound.caught();
    if (this.lives <= 0) {
      this.state = 'caught';
      this.report();
      return;
    }
    if (this.autopilot) {
      // The bot shakes free and restarts from the entrance.
      this.resetPositions();
      return;
    }
    this.state = 'caught';
  }

  resetPositions() {
    // Back to the checkpoint (entrance, or the last cob grabbed) — and the
    // farmer back to the far end of the maze, so a catch buys a real
    // second chance instead of respawning him one cell away from you.
    this.player.x = this.checkpoint.x;
    this.player.y = this.checkpoint.y;
    this.player.angle = -Math.PI / 2;
    this.farmer.reset();
    const distMap = this.maze.bfsDistances(this.maze.worldToCell(this.checkpoint.x, this.checkpoint.y));
    let best = null, bestD = -1;
    for (const [k, d] of distMap) {
      if (d > bestD) { bestD = d; best = k; }
    }
    if (best !== null) {
      const fc = this.maze.cellCenter(best % this.maze.w, Math.floor(best / this.maze.w));
      this.farmer.x = fc.x;
      this.farmer.y = fc.y;
      this.farmer.pickPatrolTarget();
    }
    this.fleeing = false;
    this.autoPath = []; this.autoIdx = 0;
  }

  escape() {
    this.timeBonus = Math.floor(this.timeLeft) * 5;
    this.score += 1000 + this.timeBonus;
    this.state = 'escaped';
    this.sound.escaped();
    this.report();
  }

  report() {
    const data = {
      state: this.state,
      score: this.score,
      lives: this.lives,
      cobs: `${this.cobsGot}/${COB_COUNT}`,
      elapsed: Math.round(this.elapsed),
      timeLeft: Math.round(this.timeLeft),
      timeBonus: this.timeBonus,
      autopilot: this.autopilot,
      cause: this.lastCause || null,
    };
    resultEl.textContent = JSON.stringify(data);
    window.__game = data;
  }

  // -- rendering ----------------------------------------------------------
  render() {
    const state = {
      maze: this.maze,
      player: this.player,
      farmer: this.farmer,
      cobs: this.maze.cobs,
      knives: this.maze.knives,
      gateOpen: this.gateOpen,
      time: this.elapsed,
    };
    if (this.state === 'playing' || this.state === 'paused') {
      this.ray.render(state);
      if (this.state === 'playing') {
        this.hud.drawPlay({
          ...state,
          score: this.score,
          cobsGot: this.cobsGot,
          cobsTotal: COB_COUNT,
          lives: this.lives,
          timeLeft: this.timeLeft,
        });
      } else {
        this.hud.drawPaused();
      }
    } else if (this.state === 'title') {
      this.ray.render(state);
      this.hud.drawTitle(state);
    } else if (this.state === 'caught') {
      this.ray.render(state);
      this.hud.drawCaught({
        score: this.score, lives: this.lives,
        cobsGot: this.cobsGot, cobsTotal: COB_COUNT,
      });
    } else if (this.state === 'escaped') {
      this.ray.render(state);
      this.hud.drawEscaped({
        score: this.score, elapsed: this.elapsed, timeBonus: this.timeBonus,
      });
    }
  }
}

const game = new Game();
window.__gameInstance = game;

// Menu keys, handled globally so they work from any state.
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'enter' || k === ' ') {
    if (game.state === 'title') game.startGame();
    else if (game.state === 'paused') { game.state = 'playing'; game.input.clear(); }
    else if (game.state === 'caught') {
      if (game.lives > 0) { game.resetPositions(); game.state = 'playing'; game.input.clear(); }
      else { game.resetRun(); game.state = 'playing'; game.input.clear(); }
    } else if (game.state === 'escaped') {
      game.resetRun(); game.state = 'playing'; game.input.clear();
    }
  }
  if (k === 'r' && (game.state === 'caught' || game.state === 'escaped')) {
    game.resetRun(); game.state = 'playing'; game.input.clear();
  }
});
