// art.js — every texture and sprite drawn in code on offscreen canvases.
// Dusk / autumn palette: corn gold, ember orange, deep violet sky.
// MAIZE RUN — first-person cornfield maze escape (make.fun turkey-run-game-01 v4).

// Corn-wall texture: tall stalks with leaves and tassels, dusk-lit.
export function makeCornTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#7a5a1e');
  grad.addColorStop(0.55, '#a87c2a');
  grad.addColorStop(1, '#5d4413');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  // Stalk columns.
  for (let x = 6; x < 128; x += 16) {
    g.strokeStyle = '#c49a3f';
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 3, 6); g.stroke();
    g.strokeStyle = '#8a6a24';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(x + 5, 128); g.lineTo(x + 8, 20); g.stroke();
    // Leaves.
    g.fillStyle = '#6f8f2e';
    for (let i = 0; i < 3; i++) {
      const ly = 34 + i * 30;
      g.beginPath();
      g.moveTo(x, ly);
      g.quadraticCurveTo(x - 14, ly + 8, x - 18, ly + 26);
      g.quadraticCurveTo(x - 4, ly + 14, x, ly + 4);
      g.fill();
      g.beginPath();
      g.moveTo(x + 3, ly + 6);
      g.quadraticCurveTo(x + 17, ly + 14, x + 20, ly + 32);
      g.quadraticCurveTo(x + 6, ly + 20, x + 3, ly + 10);
      g.fill();
    }
    // Tassel at the top.
    g.strokeStyle = '#e8c96a';
    g.lineWidth = 2;
    for (let k = -2; k <= 2; k++) {
      g.beginPath(); g.moveTo(x + 3, 8); g.lineTo(x + 3 + k * 4, 0); g.stroke();
    }
    // A golden cob on some stalks.
    if ((x / 16) % 2 === 0) {
      g.fillStyle = '#f2c94c';
      g.beginPath(); g.ellipse(x + 8, 84, 5, 11, 0.15, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#d9a92e';
      g.beginPath(); g.ellipse(x + 8, 84, 3, 9, 0.15, 0, Math.PI * 2); g.fill();
    }
  }
  return c;
}

// Farmhouse gate: weathered planks with iron bands and a warm window glow.
export function makeGateTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#8a5a2e');
  grad.addColorStop(1, '#5e3a1a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 21) {
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(x, 0, 2, 128);
    g.strokeStyle = 'rgba(255,220,150,0.25)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x + 4, 0); g.lineTo(x + 4, 128); g.stroke();
  }
  g.fillStyle = '#2e2e2e';
  g.fillRect(0, 26, 128, 7);
  g.fillRect(0, 92, 128, 7);
  // Padlock.
  g.fillStyle = '#d8b13c';
  g.fillRect(56, 56, 16, 14);
  g.strokeStyle = '#d8b13c';
  g.lineWidth = 4;
  g.beginPath(); g.arc(64, 56, 7, Math.PI, 0); g.stroke();
  // Warm glow leaking around the edges (the oven inside the farmhouse).
  const glow = g.createRadialGradient(64, 64, 10, 64, 64, 90);
  glow.addColorStop(0, 'rgba(255,150,40,0.35)');
  glow.addColorStop(1, 'rgba(255,150,40,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
  return c;
}

// The farmer, drawn as a billboard sprite: dark coat, wide-brim hat,
// lantern swinging in one hand, carving knife in the other.
export function makeFarmerSprite() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 192;
  const g = c.getContext('2d');
  // Lantern glow behind him.
  const glow = g.createRadialGradient(96, 120, 4, 96, 120, 70);
  glow.addColorStop(0, 'rgba(255,190,80,0.85)');
  glow.addColorStop(0.5, 'rgba(255,150,40,0.35)');
  glow.addColorStop(1, 'rgba(255,150,40,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 192);
  // Body: long dark coat.
  g.fillStyle = '#2a2118';
  g.beginPath();
  g.moveTo(44, 78); g.lineTo(84, 78); g.lineTo(92, 178); g.lineTo(36, 178); g.closePath();
  g.fill();
  // Coat buttons.
  g.fillStyle = '#c9a24a';
  for (let y = 92; y <= 160; y += 17) { g.beginPath(); g.arc(64, y, 2.5, 0, Math.PI * 2); g.fill(); }
  // Head + hat.
  g.fillStyle = '#e8b88a';
  g.beginPath(); g.arc(64, 58, 17, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3a2a18';
  g.beginPath(); g.ellipse(64, 44, 26, 7, 0, 0, Math.PI * 2); g.fill();
  g.fillRect(48, 22, 32, 24);
  // Eyes: two pale glints.
  g.fillStyle = '#ffe9a8';
  g.fillRect(55, 56, 4, 3); g.fillRect(69, 56, 4, 3);
  // Beard.
  g.fillStyle = '#cfc4ae';
  g.beginPath(); g.moveTo(50, 66); g.quadraticCurveTo(64, 92, 78, 66); g.closePath(); g.fill();
  // Lantern in the left hand.
  g.strokeStyle = '#1c140c'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(40, 92); g.lineTo(26, 112); g.stroke();
  g.fillStyle = '#ffd977';
  g.fillRect(18, 112, 16, 22);
  g.fillStyle = '#8a6a24';
  g.fillRect(16, 108, 20, 5); g.fillRect(16, 134, 20, 5);
  // Carving knife in the right hand.
  g.strokeStyle = '#1c140c'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(88, 92); g.lineTo(102, 108); g.stroke();
  g.save();
  g.translate(102, 108); g.rotate(0.7);
  g.fillStyle = '#dfe6ea';
  g.beginPath(); g.moveTo(0, -3); g.lineTo(30, 0); g.lineTo(0, 3); g.closePath(); g.fill();
  g.restore();
  return c;
}

// A golden corn cob pickup, glowing faintly.
export function makeCobSprite() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const glow = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  glow.addColorStop(0, 'rgba(255,210,80,0.9)');
  glow.addColorStop(1, 'rgba(255,210,80,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#f2c94c';
  g.beginPath(); g.ellipse(32, 32, 10, 20, 0.25, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c9971f'; g.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) {
    g.beginPath(); g.moveTo(32 + i * 4 - 4, 16); g.lineTo(32 + i * 4 + 2, 48); g.stroke();
  }
  g.fillStyle = '#7fae3a';
  g.beginPath(); g.moveTo(32, 52); g.quadraticCurveTo(18, 58, 14, 62); g.quadraticCurveTo(26, 60, 32, 56); g.fill();
  g.beginPath(); g.moveTo(32, 52); g.quadraticCurveTo(46, 58, 50, 62); g.quadraticCurveTo(38, 60, 32, 56); g.fill();
  return c;
}

// A sliding carving knife, glinting.
export function makeKnifeSprite() {
  const c = document.createElement('canvas');
  c.width = 96; c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = '#3a2a18';
  g.fillRect(2, 12, 22, 8);
  const grad = g.createLinearGradient(24, 0, 94, 0);
  grad.addColorStop(0, '#c8ccd0');
  grad.addColorStop(0.5, '#f4f7f8');
  grad.addColorStop(1, '#aeb6bc');
  g.fillStyle = grad;
  g.beginPath(); g.moveTo(24, 8); g.lineTo(88, 4); g.lineTo(94, 16); g.lineTo(88, 28); g.lineTo(24, 24); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(30, 12); g.lineTo(84, 9); g.stroke();
  return c;
}

// The turkey seen in the title screen: a proud bird, drawn in code.
export function drawTurkeyBadge(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  // Tail fan.
  for (let i = -2; i <= 2; i++) {
    g.save();
    g.rotate(i * 0.35);
    g.fillStyle = i % 2 ? '#8a5a2e' : '#6b4423';
    g.beginPath(); g.ellipse(0, -34, 9, 26, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c9a24a';
    g.beginPath(); g.ellipse(0, -52, 5, 8, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // Body.
  g.fillStyle = '#7a4a26';
  g.beginPath(); g.ellipse(0, 0, 26, 30, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#8f5a30';
  g.beginPath(); g.ellipse(0, -6, 20, 22, 0, 0, Math.PI * 2); g.fill();
  // Wing.
  g.fillStyle = '#5e3a1a';
  g.beginPath(); g.ellipse(-8, 2, 12, 18, 0.4, 0, Math.PI * 2); g.fill();
  // Neck + head.
  g.fillStyle = '#9c6a38';
  g.fillRect(-5, -52, 10, 26);
  g.fillStyle = '#e8a87c';
  g.beginPath(); g.arc(0, -56, 11, 0, Math.PI * 2); g.fill();
  // Wattle + beak.
  g.fillStyle = '#d43d2a';
  g.beginPath(); g.ellipse(2, -46, 3, 6, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f2c94c';
  g.beginPath(); g.moveTo(8, -58); g.lineTo(18, -54); g.lineTo(8, -50); g.closePath(); g.fill();
  // Eye.
  g.fillStyle = '#1c140c';
  g.beginPath(); g.arc(4, -59, 2.5, 0, Math.PI * 2); g.fill();
  g.restore();
}
