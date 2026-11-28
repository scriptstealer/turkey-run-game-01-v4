// hud.js — the 2D overlay: score, corn, lives, dinner countdown, compass,
// minimap, and the title / pause / caught / escaped screens.
// MAIZE RUN — first-person cornfield maze escape (make.fun turkey-run-game-01 v4).

import { CELL } from './maze.js';
import { clamp } from './utils.js';
import { drawTurkeyBadge } from './art.js';

export class Hud {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  // -- in-play overlay -------------------------------------------------
  drawPlay(state) {
    const g = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    const { score, cobsGot, cobsTotal, lives, timeLeft, player, farmer, maze, gateOpen } = state;

    // Top bar.
    g.fillStyle = 'rgba(20,10,40,0.55)';
    g.fillRect(0, 0, W, 44);
    g.fillStyle = '#ffd977';
    g.font = 'bold 22px system-ui, sans-serif';
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(`SCORE ${score}`, 16, 23);
    g.fillStyle = '#f2c94c';
    g.fillText(`🌽 ${cobsGot}/${cobsTotal}`, 220, 23);
    // Lives as hearts.
    g.textAlign = 'left';
    let lx = 360;
    for (let i = 0; i < 3; i++) {
      g.fillStyle = i < lives ? '#e0483e' : 'rgba(255,255,255,0.25)';
      g.font = '22px system-ui, sans-serif';
      g.fillText('♥', lx, 23);
      lx += 30;
    }
    // Dinner countdown.
    const mm = Math.floor(Math.max(0, timeLeft) / 60);
    const ss = Math.floor(Math.max(0, timeLeft) % 60).toString().padStart(2, '0');
    g.fillStyle = timeLeft < 60 ? '#ff6a4d' : '#fff3d6';
    g.font = 'bold 22px system-ui, sans-serif';
    g.textAlign = 'right';
    g.fillText(`DINNER IN ${mm}:${ss}`, W - 16, 23);

    // Compass strip under the top bar.
    const dirs = [['N', -Math.PI / 2], ['E', 0], ['S', Math.PI / 2], ['W', Math.PI]];
    g.textAlign = 'center';
    g.font = 'bold 15px system-ui, sans-serif';
    for (const [label, ang] of dirs) {
      let rel = ang - player.angle;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      const x = W / 2 + (rel / (Math.PI / 3)) * (W / 2);
      if (x < 20 || x > W - 20) continue;
      g.fillStyle = label === 'N' ? '#ffd977' : 'rgba(255,243,214,0.8)';
      g.fillText(label, x, 64);
    }
    // Gate marker on the compass when it is open.
    if (gateOpen) {
      const gc = maze.cellCenter(maze.gate.x, maze.gate.y);
      const gang = Math.atan2(gc.y - player.y, gc.x - player.x);
      let rel = gang - player.angle;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      const x = W / 2 + (rel / (Math.PI / 3)) * (W / 2);
      if (x >= 20 && x <= W - 20) {
        g.fillStyle = '#7dff9a';
        g.fillText('⬢ GATE', x, 84);
      }
    }

    // Warning when the farmer is near.
    const fd = Math.hypot(farmer.x - player.x, farmer.y - player.y);
    if (fd < 260) {
      const danger = farmer.state === 'chase';
      g.fillStyle = danger ? '#ff5340' : '#ffb13d';
      g.font = 'bold 20px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(danger ? '⚠ HE SEES YOU — RUN!' : '… footsteps … he is close …', W / 2, H - 130);
    }
    // Gate hint.
    if (!gateOpen) {
      g.fillStyle = 'rgba(255,243,214,0.85)';
      g.font = '16px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(`Collect all ${cobsTotal} golden corn cobs to unlock the farmhouse gate`, W / 2, H - 16);
    } else {
      g.fillStyle = '#7dff9a';
      g.font = 'bold 17px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('THE GATE IS OPEN — follow the green marker to the farmhouse!', W / 2, H - 16);
    }

    this.drawMinimap(state);
  }

  drawMinimap(state) {
    const g = this.ctx;
    const { maze, player, farmer, cobs, gateOpen } = state;
    const S = 168; // minimap size
    const x0 = this.canvas.width - S - 14, y0 = 58;
    const cell = S / maze.w;
    g.fillStyle = 'rgba(16,8,32,0.72)';
    g.fillRect(x0 - 4, y0 - 4, S + 8, S + 8);
    g.strokeStyle = 'rgba(255,217,119,0.6)';
    g.strokeRect(x0 - 4, y0 - 4, S + 8, S + 8);
    // Corn walls as dark blocks, paths as open ground.
    for (let y = 0; y < maze.h; y++) {
      for (let x = 0; x < maze.w; x++) {
        const px = x0 + x * cell, py = y0 + y * cell;
        g.fillStyle = '#3d2f16';
        g.fillRect(px, py, cell, cell);
        // Open floor where the cell connects anywhere.
        if (maze.neighbours(x, y).length) {
          g.fillStyle = '#8a6a2e';
          g.fillRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
        }
      }
    }
    // Cobs.
    for (const cob of cobs) {
      if (cob.taken) continue;
      g.fillStyle = '#f2c94c';
      g.beginPath();
      g.arc(x0 + (cob.cx + 0.5) * cell, y0 + (cob.cy + 0.5) * cell, 3, 0, Math.PI * 2);
      g.fill();
    }
    // Gate: red padlock, green when open.
    g.fillStyle = gateOpen ? '#7dff9a' : '#ff5340';
    g.fillRect(x0 + (maze.gate.x + 0.25) * cell, y0 + (maze.gate.y + 0.25) * cell, cell * 0.5, cell * 0.5);
    // Farmer: orange lantern dot (only when he is near enough to hear).
    const fd = Math.hypot(farmer.x - player.x, farmer.y - player.y);
    if (fd < 420) {
      const fc = maze.worldToCell(farmer.x, farmer.y);
      g.fillStyle = '#ff9a2a';
      g.beginPath();
      g.arc(x0 + (fc.x + 0.5) * cell, y0 + (fc.y + 0.5) * cell, 4.5, 0, Math.PI * 2);
      g.fill();
    }
    // Player arrow.
    const pc = maze.worldToCell(player.x, player.y);
    const px = x0 + (pc.x + 0.5) * cell, py = y0 + (pc.y + 0.5) * cell;
    g.save();
    g.translate(px, py);
    g.rotate(player.angle + Math.PI / 2);
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(0, -6); g.lineTo(4.5, 5); g.lineTo(-4.5, 5); g.closePath(); g.fill();
    g.restore();
  }

  // -- full screens ------------------------------------------------------
  _panel(g, W, H, title, lines, foot, accent) {
    g.fillStyle = 'rgba(16,8,32,0.82)';
    g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    g.fillStyle = accent || '#ffd977';
    g.font = 'bold 54px system-ui, sans-serif';
    g.fillText(title, W / 2, H * 0.30);
    g.fillStyle = '#fff3d6';
    g.font = '21px system-ui, sans-serif';
    lines.forEach((ln, i) => g.fillText(ln, W / 2, H * 0.30 + 52 + i * 32));
    if (foot) {
      g.fillStyle = '#ffd977';
      g.font = 'bold 20px system-ui, sans-serif';
      g.fillText(foot, W / 2, H * 0.78);
    }
  }

  drawTitle(state) {
    const g = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    g.fillStyle = 'rgba(16,8,32,0.82)';
    g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    g.fillStyle = '#ffd977';
    g.font = 'bold 54px system-ui, sans-serif';
    g.fillText('MAIZE RUN', W / 2, H * 0.20);
    g.fillStyle = '#fff3d6';
    g.font = '21px system-ui, sans-serif';
    const lines = [
      'Thanksgiving eve. Dusk falls on the cornfield.',
      'The farmer hunts the rows with his lantern and his carving knife —',
      'and the oven in the farmhouse is already glowing.',
      'Find all 6 golden corn cobs to unlock the farmhouse gate,',
      'then slip out before dinner is served. Mind the sliding knives.',
    ];
    lines.forEach((ln, i) => g.fillText(ln, W / 2, H * 0.20 + 52 + i * 32));
    drawTurkeyBadge(g, W / 2, H * 0.60, 1.1);
    g.fillStyle = '#ffd977';
    g.font = 'bold 20px system-ui, sans-serif';
    g.fillText('WASD move · mouse to look · SHIFT sprint · ENTER to play', W / 2, H * 0.82);
    g.fillStyle = 'rgba(255,243,214,0.75)';
    g.font = '15px system-ui, sans-serif';
    g.fillText('3 lives · dinner in 5:00 · the farmer never stops hunting', W / 2, H * 0.88);
    void state;
  }

  drawPaused() {
    const g = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    this._panel(g, W, H, 'PAUSED', [
      'The corn stands still. The farmer does not — well, right now he does.',
      '',
      'WASD move · mouse to look · SHIFT sprint',
      'Grab corn, unlock the gate, escape before dinner.',
    ], 'Press P or ENTER to keep running', '#fff3d6');
  }

  drawCaught(state) {
    const g = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    const left = state.lives;
    this._panel(g, W, H, left > 0 ? 'CAUGHT!' : 'ON THE MENU', [
      left > 0
        ? `The farmer grabbed you by the wing! ${left} ${left === 1 ? 'life' : 'lives'} left —`
        : 'The farmer caught you three times. Dinner is served.',
      left > 0 ? 'You wriggle free and dash back to the last corn you grabbed.' : '',
      `Score ${state.score} · corn ${state.cobsGot}/${state.cobsTotal}`,
    ].filter(Boolean), left > 0 ? 'Press ENTER to run again' : 'Press ENTER to try a new maze', '#ff6a4d');
  }

  drawEscaped(state) {
    const g = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    const mins = Math.floor(state.elapsed / 60);
    const secs = Math.floor(state.elapsed % 60).toString().padStart(2, '0');
    this._panel(g, W, H, 'ESCAPED!', [
      'You burst through the farmhouse gate as the oven timer dings.',
      'The cornfield swallows your tracks. Thanksgiving is cancelled —',
      'for you, anyway.',
      '',
      `Time ${mins}:${secs} · time bonus +${state.timeBonus} · final score ${state.score}`,
    ], 'Press ENTER to play again', '#7dff9a');
    drawTurkeyBadge(g, W / 2, H * 0.70, 1.0);
  }
}
