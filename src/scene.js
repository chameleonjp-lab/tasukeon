import { arrows, robotSwitches, robotTrack } from './stages.js';

const sprite = new Image();
sprite.src = new URL('../assets/chameleon.webp', import.meta.url).href;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function disc(ctx, color, x, y, rx, ry) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function polygon(ctx, color, points) {
  ctx.beginPath();
  for (const [i, point] of points.entries()) {
    if (i === 0) ctx.moveTo(...point);
    else ctx.lineTo(...point);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function text(ctx, content, x, y, color = '#fff1b0', size = 17) {
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(content, x, y);
}

function line(ctx, color, width, x, y, nx, ny) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(nx, ny);
  ctx.stroke();
}

const palettes = {
  '01': ['#101e22', '#285549', '#548265', '#18362f'],
  '12': ['#111d37', '#2d4e5a', '#557380', '#182d41'],
  '25': ['#211a2a', '#51414a', '#876777', '#362938'],
  '31': ['#211d24', '#535447', '#84816a', '#342f31'],
  '42': ['#351723', '#80443c', '#a7704d', '#3e2024'],
  cover: ['#182f2a', '#60834b', '#8fa35d', '#213e30'],
};

function noise(i) {
  return Math.cos(i * 98.781) * .5 + .5;
}

const scenery = new Map();
function backdrop(ctx, key) {
  let picture = scenery.get(key);
  if (!picture) {
    picture = document.createElement('canvas');
    picture.width = 640;
    picture.height = 320;
    const layer = picture.getContext('2d');
    const [dark, glow, stone, shade] = palettes[key];
    const light = layer.createRadialGradient(345, 8, 30, 316, 94, 415);
    light.addColorStop(0, glow);
    light.addColorStop(1, dark);
    fill(layer, light, 0, 0, 640, 320);
    polygon(layer, '#f9e6a00d', [[330, 0], [363, 0], [500, 278], [380, 278]]);
    polygon(layer, '#e0eec212', [[269, 0], [329, 0], [252, 291], [91, 290]]);

    for (let i = 0; i < 16; i++) {
      const x = i * 47 - 18;
      const y = 31 + noise(i) * 93;
      polygon(layer, shade, [[x, 0], [x + 52, 0], [x + 33, y], [x + 12, y * .65]]);
    }
    for (let i = 0; i < 11; i++) {
      const x = i * 70 - 23;
      const y = 190 + noise(i + 22) * 60;
      polygon(layer, shade, [[x, 320], [x + 7, y], [x + 26, y - 23], [x + 68, y + 41], [x + 83, 320]]);
      line(layer, stone + '66', 1.5, x + 8, y, x + 25, y - 19);
    }
    for (let i = 0; i < 60; i++) {
      const x = noise(i + 75) * 640;
      const y = noise(i + 500) * 320;
      disc(layer, i % 4 === 0 ? '#f5e6a949' : '#d9dd9a1c', x, y, 1 + noise(i) * 2, 1);
    }
    for (const [x, y, sign] of [[17, 320, 1], [58, 320, 1], [620, 317, -1], [584, 320, -1]]) {
      for (let i = 0; i < 6; i++) {
        const up = 24 + i * 10;
        polygon(layer, i % 2 ? stone : shade, [
          [x, y], [x + sign * (17 + i * 8), y - up - 10],
          [x + sign * (39 + i * 8), y - up - 13], [x + sign * (24 + i * 6), y - up + 11],
        ]);
      }
    }
    scenery.set(key, picture);
  }
  ctx.drawImage(picture, 0, 0);
}

function rock(ctx, x, y, w, h, cap = '#93aa61') {
  polygon(ctx, '#222b27', [[x, y + 5], [x + w, y], [x + w - 16, y + h], [x + 12, y + h + 9]]);
  polygon(ctx, cap, [[x, y + 2], [x + w - 12, y - 6], [x + w, y], [x + w - 18, y + 9], [x + 10, y + 13]]);
  for (let i = 1; i * 27 < w - 17; i++) {
    line(ctx, '#abb99732', 1.5, x + i * 27, y + 16, x + i * 27 - 9, y + h - 2);
  }
}

function hero(ctx, x, floor, size, wobble = 0) {
  disc(ctx, '#111b1885', x + size * .53, floor + 2, size * .33, 4);
  if (sprite.complete && sprite.naturalWidth) {
    const width = size * sprite.naturalWidth / sprite.naturalHeight;
    ctx.drawImage(sprite, x, floor - size + wobble, width, size);
  } else {
    disc(ctx, '#89c85e', x + size * .58, floor - size * .59, size * .25, size * .38);
    disc(ctx, '#d3e887', x + size * .68, floor - size * .78, size * .19, size * .17);
    disc(ctx, '#203828', x + size * .74, floor - size * .79, size * .05, size * .06);
    line(ctx, '#9dc859', 5, x + size * .46, floor - 30, x + size * .38, floor);
    line(ctx, '#9dc859', 5, x + size * .66, floor - 30, x + size * .76, floor);
  }
}

function water(ctx, y, time, x = 0, w = 640) {
  const gradient = ctx.createLinearGradient(0, y, 0, y + 86);
  gradient.addColorStop(0, '#62c6b7bc');
  gradient.addColorStop(1, '#146074e8');
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i <= w; i += 8) ctx.lineTo(x + i, y + Math.sin(i * .044 + time * .005) * 3);
  ctx.lineTo(x + w, 320);
  ctx.lineTo(x, 320);
  ctx.fillStyle = gradient;
  ctx.fill();
  line(ctx, '#a1e5d7c9', 2, x, y + 3, x + w, y + 3);
  for (let i = 0; i < 14; i++) {
    const a = x + noise(i + 6) * (w - 21);
    const b = y + 10 + noise(i + 9) * 56;
    line(ctx, '#c9f6ef55', 2, a, b, a + 8 + noise(i) * 12, b);
  }
}

function exitDoor(ctx, x, y) {
  fill(ctx, '#17241d', x - 4, y - 24, 54, 69);
  disc(ctx, '#d3ab53', x + 23, y - 16, 25, 25);
  fill(ctx, '#d3ab53', x - 2, y - 16, 50, 63);
  disc(ctx, '#ffebae', x + 23, y - 12, 18, 20);
  fill(ctx, '#ffebae', x + 5, y - 12, 36, 55);
  text(ctx, '→', x + 23, y + 12, '#442d1f', 25);
}

function drainage(ctx, progress, time, run) {
  const y = 275 - 117 * progress;
  polygon(ctx, '#191f27', [[0, 12], [96, 12], [96, 41], [60, 64], [0, 54]]);
  for (let i = 0; i < 5; i++) {
    line(ctx, '#80cfc5a6', 6, 23 + i * 11, 51, 11 + i * 12, y);
  }
  rock(ctx, 332, 158, 248, 101);
  exitDoor(ctx, 545, 113);
  line(ctx, '#fa9a766a', 2, 10, 158, 333, 158);
  hero(ctx, 365 + run * 132, 158, 113, -Math.abs(Math.sin(run * 11)) * 7);
  water(ctx, run ? y + run * 84 : y, time);
}

function well(ctx, game, progress, time, run) {
  const floor = 211 - game.state.balloons * 32;
  const balloonColors = ['#f6b76b', '#f69d99', '#96cfef', '#b3d977'];
  fill(ctx, '#314948', 146, 0, 360, 320);
  fill(ctx, '#192e3b', 179, 0, 294, 320);
  for (let i = 0; i < 9; i++) {
    line(ctx, '#76948356', 2, 146, i * 32, 179, i * 32);
    line(ctx, '#76948356', 2, 473, i * 32, 506, i * 32);
  }
  rock(ctx, 476, 90, 164, 210);
  exitDoor(ctx, 554, 49);
  water(ctx, 280 - 70 * progress, time, 179, 294);
  const px = 230 + run * 245;
  const py = floor + run * (90 - floor);
  rock(ctx, px - 21, py + 4, 151, 19, '#b09764');
  hero(ctx, px + 14, py, 98);
  for (let i = 0; i < game.state.balloons; i++) {
    const x = px + 3 + i * 35;
    const y = Math.max(18, py - 105 + (i % 2) * 15);
    line(ctx, '#efdeb2', 2, x, y + 23, px + 12 + i * 31, py);
    disc(ctx, balloonColors[i], x, y, 16, 22);
    disc(ctx, '#ffffff75', x - 5, y - 8, 4, 8);
  }
}

const routeX = x => 63 + x * 97;
const routeY = y => 43 + y * 61;

function depot(ctx, state, run) {
  for (const [[x, y], [nx, ny]] of robotTrack) {
    line(ctx, '#29212b', 24, routeX(x), routeY(y), routeX(nx), routeY(ny));
    line(ctx, '#988b7b', 12, routeX(x), routeY(y), routeX(nx), routeY(ny));
    line(ctx, '#4b4244', 2, routeX(x), routeY(y), routeX(nx), routeY(ny));
  }
  for (const [i, [x, y]] of robotSwitches.entries()) {
    disc(ctx, '#f6bf68', routeX(x), routeY(y), 18, 18);
    disc(ctx, '#584138', routeX(x), routeY(y), 15, 15);
    text(ctx, arrows[state.switches[i]], routeX(x), routeY(y), '#ffdf8b', 23);
    text(ctx, String(i + 1), routeX(x), routeY(y) + 28, '#ffd37e', 12);
  }
  fill(ctx, '#234d47', routeX(3) - 24, routeY(3) - 17, 48, 35);
  text(ctx, '⚡', routeX(3), routeY(3), '#e3dc77', 21);
  text(ctx, '充電台', routeX(3), routeY(3) + 25, '#f3e1af', 14);
  exitDoor(ctx, routeX(5) - 15, routeY(2) - 44);
  const x = routeX(state.robot[0]);
  const y = routeY(state.robot[1]);
  fill(ctx, '#1e212b', x - 21, y + 2, 42, 16);
  fill(ctx, '#bac0bb', x - 17, y - 22, 34, 32);
  fill(ctx, '#51414c', x - 12, y - 16, 24, 13);
  disc(ctx, state.charged ? '#9ce39a' : '#fec578', x - 6, y - 10, 3, 3);
  disc(ctx, state.charged ? '#9ce39a' : '#fec578', x + 6, y - 10, 3, 3);
  hero(ctx, routeX(4) - 42 + run * 85, routeY(2) + 6, 98, -Math.abs(Math.sin(run * 11)) * 7);
}

function ceiling(ctx, state, run) {
  const floor = 228;
  rock(ctx, 55, floor, 550, 87, '#9d9778');
  for (const [i, x] of [75, 333].entries()) {
    const y = floor - state.gap[i] * 30;
    fill(ctx, '#514d41', x, 0, 232, y);
    rock(ctx, x - 5, y, 241, 14, '#aca674');
    const supportX = i ? 527 : 111;
    for (let j = 0; j < state.supports[i]; j++) {
      fill(ctx, '#966e49', supportX, floor - 29 * (j + 1), 23, 29);
      fill(ctx, '#d9bb7c', supportX - 4, floor - 29 * (j + 1), 31, 4);
    }
    text(ctx, i === 0 ? '左' : '右', supportX + 12, floor + 25, '#ffda93', 17);
  }
  exitDoor(ctx, 575, 183);
  text(ctx, '継', 442, floor + 22, '#ffd781', 17);
  const size = Math.min(111, Math.max(53, Math.min(...state.gap) * 28));
  hero(ctx, 257 + run * 244, floor, size, -Math.abs(Math.sin(run * 11)) * 5);
}

function ravine(ctx, state, progress, time, run) {
  rock(ctx, 0, 204, 235, 120, '#a58b5b');
  rock(ctx, 408, 204, 232, 120, '#a58b5b');
  exitDoor(ctx, 552, 158);
  const snuffed = state.valves === 2;
  if (!snuffed) {
    for (let i = 0; i < 32; i++) {
      const x = 271 + (noise(i + 2) - .5) * (85 + progress * 183);
      const phase = reducedMotion.matches ? 0 : time * (.044 + noise(i + 4) * .028);
      const y = 287 - (phase + noise(i) * 520) % (71 + progress * 140);
      disc(ctx, i % 3 ? '#e99a56bd' : '#ffd17db3', x, y, 1 + noise(i) * 4, 2 + noise(i) * 4);
    }
  }
  line(ctx, '#cb9870', 3, 211, 183, 211, 101);
  line(ctx, '#cb9870', 3, 419, 184, 419, 101);
  line(ctx, '#bb9566', 4, 211, 101, run ? 421 : 266, run ? 101 : 129);
  if (run) {
    for (let i = 0; i < 12; i++) fill(ctx, '#c5a677', 221 + i * 17, 198 - Math.sin(i / 11 * Math.PI) * 9, 16, 11);
  } else {
    for (let i = 0; i < 9; i++) fill(ctx, '#b28a63', 213 + i * 3, 192 - i * 11, 22, 9);
  }
  for (let i = 0; i < 2; i++) {
    disc(ctx, i < state.valves ? '#81c8bc' : '#a16354', 61 + i * 48, 225, 14, 14);
    text(ctx, i < state.valves ? '✓' : String(i + 1), 61 + i * 48, 225, '#f4e8ba', 14);
  }
  hero(ctx, 105 + run * 408, 203, 112, -Math.abs(Math.sin(run * 11)) * 8);
}

export function paintCover(canvas) {
  const paint = () => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    backdrop(ctx, 'cover');
    disc(ctx, '#cad7862e', 344, 144, 143, 133);
    rock(ctx, 117, 275, 396, 53, '#97ac5e');
    hero(ctx, 173, 278, 254);
    const depth = ctx.createLinearGradient(0, 285, 0, 320);
    depth.addColorStop(0, '#253b2900');
    depth.addColorStop(1, '#253b29');
    fill(ctx, depth, 0, 285, 640, 35);
  };
  paint();
  sprite.addEventListener('load', paint, { once: true });
}

export function createScene(canvas) {
  const ctx = canvas.getContext('2d');
  let lastGame;
  let lastProgress;
  let lastRun;
  let lastTime;
  return (game, progress, time, run) => {
    if (!ctx) return;
    const frameTime = reducedMotion.matches ? 0 : Math.floor(time / 50) * 50;
    if (lastGame === game && lastProgress === progress && lastRun === run &&
      lastTime === frameTime) return;
    lastGame = game;
    lastProgress = progress;
    lastRun = run;
    lastTime = frameTime;
    backdrop(ctx, game.stage.id);
    switch (game.stage.id) {
      case '01': drainage(ctx, progress, frameTime, run); break;
      case '12': well(ctx, game, progress, frameTime, run); break;
      case '25': depot(ctx, game.state, run); break;
      case '31': ceiling(ctx, game.state, run); break;
      case '42': ravine(ctx, game.state, progress, frameTime, run); break;
    }
  };
}
