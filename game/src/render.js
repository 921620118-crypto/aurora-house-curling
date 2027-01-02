// All drawing: the pebbled sheet from above, the house, stones with handles,
// brush trails, the aim line, and the scoreboard panel.
import { SHEET, distanceToButton } from './physics.js';

export const TEAM_STYLE = {
  you: { name: 'Aurora', handle: '#0e9f8a', dark: '#076b5d', light: '#5eead4' },
  rival: { name: 'Ember', handle: '#e4572e', dark: '#9c3517', light: '#ffb59d' },
};

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Deterministic pebble speckle so the ice looks the same every frame.
function pebble(ctx) {
  let seed = 1234567;
  const next = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 900; i++) {
    const x = SHEET.left + next() * (SHEET.right - SHEET.left);
    const y = SHEET.top + next() * (SHEET.bottom - SHEET.top);
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.fillStyle = 'rgba(90,140,180,0.16)';
  for (let i = 0; i < 500; i++) {
    const x = SHEET.left + next() * (SHEET.right - SHEET.left);
    const y = SHEET.top + next() * (SHEET.bottom - SHEET.top);
    ctx.fillRect(x, y, 2.2, 1.2);
  }
}

function drawSheet(ctx, time) {
  const gradient = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  gradient.addColorStop(0, '#eef7fd');
  gradient.addColorStop(0.5, '#d9ecf7');
  gradient.addColorStop(1, '#c9e2f2');
  ctx.fillStyle = '#0a2036';
  ctx.fillRect(0, 0, 1280, 720);
  // Aurora wash above the rink boards.
  const aurora = ctx.createLinearGradient(0, 0, 1280, 0);
  aurora.addColorStop(0, 'rgba(67,232,176,0.20)');
  aurora.addColorStop(0.55, 'rgba(80,140,255,0.10)');
  aurora.addColorStop(1, 'rgba(190,90,255,0.16)');
  ctx.fillStyle = aurora;
  ctx.fillRect(0, 0, 1280, 720);
  // Aurora ribbons drifting over the boards.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 32) {
      const y = 26 + band * 18 + Math.sin(x / 190 + band * 1.7 + (time || 0) * 0.35) * 13;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = band === 1 ? 'rgba(140,120,255,0.35)' : 'rgba(67,232,176,0.38)';
    ctx.lineWidth = 7 - band;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Arena crowd: rows of silhouettes and phone lights along both boards.
  let crowdSeed = 987654;
  const crowdNext = () => {
    crowdSeed = (crowdSeed * 1103515245 + 12345) % 2147483648;
    return crowdSeed / 2147483648;
  };
  for (const rowY of [34, 692]) {
    for (let x = 70; x < 940; x += 17) {
      const bob = Math.sin((time || 0) * 2 + x * 0.11) * 1.6;
      ctx.beginPath();
      ctx.arc(x + crowdNext() * 6, rowY + bob, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(16,34,54,0.92)';
      ctx.fill();
      if (crowdNext() > 0.86) {
        ctx.fillStyle = 'rgba(255,240,190,0.95)';
        ctx.fillRect(x + 5, rowY - 8 + bob, 2.4, 3.6);
      }
    }
  }

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundedRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 26);
  ctx.fillStyle = '#7c4a21';
  ctx.fill();
  ctx.restore();
  roundedRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 16);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.save();
  roundedRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 16);
  ctx.clip();
  pebble(ctx);
  // Floodlit lane shading: brighter through the middle of the sheet.
  const lane = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  lane.addColorStop(0, 'rgba(70,120,170,0.13)');
  lane.addColorStop(0.5, 'rgba(255,255,255,0.16)');
  lane.addColorStop(1, 'rgba(70,120,170,0.13)');
  ctx.fillStyle = lane;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);

  // House rings: twelve-foot, eight-foot, four-foot and the button.
  const rings = [
    [SHEET.houseRadius, '#2f6fb4'],
    [112, '#f4f9fc'],
    [70, '#d64541'],
    [28, '#f4f9fc'],
  ];
  for (const [radius, colour] of rings) {
    ctx.beginPath();
    ctx.arc(SHEET.houseX, SHEET.houseY, radius, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(SHEET.houseX, SHEET.houseY, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#173a5e';
  ctx.fill();

  // Lines: centre, tee, hog, back, and the hack at the delivery end.
  ctx.strokeStyle = 'rgba(23,58,94,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.left, SHEET.centreY);
  ctx.lineTo(SHEET.right, SHEET.centreY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(214,69,65,0.8)';
  ctx.lineWidth = 4;
  for (const x of [SHEET.hogX, SHEET.backX]) {
    ctx.beginPath();
    ctx.moveTo(x, SHEET.top);
    ctx.lineTo(x, SHEET.bottom);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(23,58,94,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.houseX, SHEET.top);
  ctx.lineTo(SHEET.houseX, SHEET.bottom);
  ctx.stroke();
  ctx.fillStyle = '#173a5e';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('HOG LINE', SHEET.hogX - 38, SHEET.top + 24);
  ctx.fillText('HOUSE', SHEET.houseX - 30, SHEET.top + 24);
  // Hack footholds.
  ctx.fillStyle = '#33475e';
  roundedRect(ctx, SHEET.hackX - 26, SHEET.centreY - 30, 16, 60, 5);
  ctx.fill();
  ctx.restore();
}

function drawStone(ctx, stone, isShot, counting) {
  const style = TEAM_STYLE[stone.team];
  // Brush trail: twin frost streaks where the sweepers worked the ice.
  if (stone.trail.length > 1) {
    for (const offset of [-13, 13]) {
      ctx.beginPath();
      stone.trail.forEach((mark, index) => {
        const px = mark.x;
        const py = mark.y + offset;
        if (index === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = 'rgba(96,165,215,0.55)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.beginPath();
  ctx.ellipse(3, 5, SHEET.stoneRadius, SHEET.stoneRadius * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,45,70,0.28)';
  ctx.fill();
  const body = ctx.createRadialGradient(-6, -7, 3, 0, 0, SHEET.stoneRadius + 2);
  body.addColorStop(0, '#8d99a6');
  body.addColorStop(0.55, '#5d6a78');
  body.addColorStop(1, '#39434f');
  ctx.beginPath();
  ctx.arc(0, 0, SHEET.stoneRadius, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,20,32,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, SHEET.stoneRadius * 0.68, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.stroke();
  // Polished granite bevel and a floodlight glint.
  ctx.beginPath();
  ctx.arc(0, 0, SHEET.stoneRadius - 2.5, Math.PI * 0.9, Math.PI * 1.65);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-7, -9, 5.5, 3.2, -0.7, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
  // Handle, rotated by the stone's spin so curl reads on screen.
  ctx.rotate(stone.angle);
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = style.handle;
  ctx.fill();
  ctx.strokeStyle = style.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  roundedRect(ctx, -3.2, -15, 6.4, 15, 3);
  ctx.fillStyle = style.light;
  ctx.fill();
  ctx.restore();
  if (counting) {
    ctx.beginPath();
    ctx.arc(stone.x + SHEET.stoneRadius - 2, stone.y - SHEET.stoneRadius + 2, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffc857';
    ctx.fill();
    ctx.strokeStyle = '#8a5a00';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  if (isShot) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, SHEET.stoneRadius + 7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,200,87,0.95)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawBroom(ctx, stone, sweeping, time) {
  if (!sweeping) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 30) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const sway = Math.sin(time * 26) * 16;
  const bx = stone.x + ux * 44 - uy * sway;
  const by = stone.y + uy * 44 + ux * sway;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(0, -58);
  ctx.stroke();
  roundedRect(ctx, -24, -10, 48, 13, 5);
  ctx.fillStyle = '#ffc857';
  ctx.fill();
  ctx.strokeStyle = '#a86f12';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(23,58,94,0.9)';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('SWEEP!', bx - 32, by - 70);
}

function drawAim(ctx, state) {
  if (state.phase !== 'aim' && state.phase !== 'charge') return;
  const preview = state.preview;
  if (preview) {
    ctx.fillStyle = 'rgba(23,58,94,0.75)';
    for (const point of preview.points) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(preview.restX, preview.restY, SHEET.stoneRadius, 0, Math.PI * 2);
    ctx.strokeStyle = preview.removed ? 'rgba(214,69,65,0.9)' : 'rgba(14,159,138,0.9)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Curl indicator beside the hack.
  ctx.fillStyle = '#173a5e';
  ctx.font = '800 16px system-ui, sans-serif';
  const label = state.spin < 0 ? 'IN-TURN  (curls down)' : 'OUT-TURN  (curls up)';
  ctx.fillText(label, SHEET.hackX - 70, SHEET.centreY + 86);
  ctx.beginPath();
  ctx.arc(SHEET.hackX, SHEET.centreY, 30, state.spin < 0 ? 0.3 : -2.4, state.spin < 0 ? 2.2 : -0.5, state.spin > 0);
  ctx.strokeStyle = '#0e9f8a';
  ctx.lineWidth = 4;
  ctx.stroke();
}

function drawPower(ctx, state) {
  const x = 84;
  const y = 664;
  const w = 500;
  ctx.fillStyle = 'rgba(7,21,34,0.82)';
  roundedRect(ctx, x - 14, y - 30, w + 210, 48, 14);
  ctx.fill();
  ctx.fillStyle = '#eef7ff';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('WEIGHT', x, y - 8);
  const zones = [
    [0, 0.52, '#43e8b0', 'DRAW'],
    [0.52, 0.78, '#ffc857', 'HIT'],
    [0.78, 1, '#ff6b5e', 'PEEL'],
  ];
  for (const [from, to, colour, name] of zones) {
    ctx.fillStyle = colour;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x + 86 + from * w, y - 22, (to - from) * w, 18);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#dceef8';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(name, x + 92 + from * w, y + 12);
  }
  const power = state.phase === 'charge' ? state.power : state.lastPower;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + 86 + Math.min(1, power) * w - 2, y - 27, 4, 28);
  ctx.fillStyle = '#ffc857';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(state.message, x + 606, y - 4);
}

function drawScoreboard(ctx, state) {
  const x = 958;
  ctx.fillStyle = 'rgba(7,21,34,0.90)';
  roundedRect(ctx, x, 58, 292, 604, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(67,232,176,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#43e8b0';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('SCOREBOARD', x + 24, 102);
  ctx.fillStyle = '#eef7ff';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('END ' + Math.min(state.end, state.totalEnds) + ' of ' + state.totalEnds, x + 24, 140);
  const hammerStyle = TEAM_STYLE[state.hammer];
  ctx.fillStyle = hammerStyle.light;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('HAMMER: ' + hammerStyle.name, x + 24, 172);

  let rowY = 214;
  for (const team of ['you', 'rival']) {
    const style = TEAM_STYLE[team];
    ctx.beginPath();
    ctx.arc(x + 36, rowY - 8, 13, 0, Math.PI * 2);
    ctx.fillStyle = style.handle;
    ctx.fill();
    ctx.fillStyle = '#eef7ff';
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillText(style.name, x + 60, rowY);
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.fillText(String(state.score[team]), x + 228, rowY + 4);
    // Stones still to throw this end, as little handles.
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(x + 34 + i * 30, rowY + 28, 10, 0, Math.PI * 2);
      ctx.fillStyle = i < 8 - state.thrown[team] ? style.handle : 'rgba(169,198,220,0.22)';
      ctx.fill();
    }
    rowY += 96;
  }

  ctx.fillStyle = '#a9c6dc';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('END BY END', x + 24, rowY + 6);
  ctx.font = '700 16px system-ui, sans-serif';
  let lineY = rowY + 34;
  for (let end = 1; end <= state.totalEnds; end++) {
    const result = state.endResults[end - 1];
    ctx.fillStyle = '#a9c6dc';
    ctx.fillText('End ' + end, x + 24, lineY);
    ctx.fillStyle = '#eef7ff';
    const text = result
      ? (result.team ? TEAM_STYLE[result.team].name + ' +' + result.points : 'Blank end')
      : (end === state.end ? 'in play' : '-');
    ctx.fillText(text, x + 104, lineY);
    lineY += 27;
  }

  ctx.fillStyle = '#ffc857';
  ctx.font = '800 17px system-ui, sans-serif';
  const turnText = state.phase === 'over'
    ? 'MATCH OVER'
    : state.turn === 'you' ? 'YOUR STONE' : 'EMBER TO PLAY';
  ctx.fillText(turnText, x + 24, 606);
  ctx.fillStyle = '#dceef8';
  ctx.font = '600 15px system-ui, sans-serif';
  wrapText(ctx, state.callText, x + 24, 632, 244, 20);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text).split(' ');
  let line = '';
  let cursorY = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cursorY);
}

// Broadcast-style house close-up in the corner, so counting stones read
// at a glance even when the full sheet is shrunk.
function drawHouseInset(ctx, state) {
  const cx = 158;
  const cy = 498;
  const radius = 86;
  const scale = radius / (SHEET.houseRadius + 26);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(7,21,34,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(67,232,176,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#dceef8';
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  const rings = [[SHEET.houseRadius, '#2f6fb4'], [112, '#f4f9fc'], [70, '#d64541'], [28, '#f4f9fc']];
  for (const [ringRadius, colour] of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius * scale, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  }
  for (const stone of state.stones) {
    if (stone.removed) continue;
    const ix = cx + (stone.x - SHEET.houseX) * scale;
    const iy = cy + (stone.y - SHEET.houseY) * scale;
    if (Math.hypot(ix - cx, iy - cy) > radius) continue;
    ctx.beginPath();
    ctx.arc(ix, iy, SHEET.stoneRadius * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#4a5563';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ix, iy, SHEET.stoneRadius * scale * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = TEAM_STYLE[stone.team].handle;
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#eef7ff';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('HOUSE CAM', cx - 38, cy + radius + 24);
}

export function drawScene(ctx, state, time) {
  drawSheet(ctx, time);
  const live = state.stones.filter((stone) => !stone.removed);
  const shot = live
    .filter((stone) => distanceToButton(stone) <= SHEET.houseRadius + SHEET.stoneRadius)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  const inHouse = live
    .filter((stone) => distanceToButton(stone) <= SHEET.houseRadius + SHEET.stoneRadius)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const counting = new Set();
  if (inHouse.length > 0) {
    const winner = inHouse[0].team;
    const rivalBest = inHouse.find((stone) => stone.team !== winner);
    for (const stone of inHouse) {
      if (stone.team === winner && (!rivalBest || distanceToButton(stone) < distanceToButton(rivalBest))) counting.add(stone);
    }
  }
  for (const stone of live) drawStone(ctx, stone, stone === shot, counting.has(stone));
  drawHouseInset(ctx, state);
  if (state.activeStone && !state.activeStone.removed) {
    drawBroom(ctx, state.activeStone, state.sweeping, time);
  }
  // Ice spray from granite hits.
  for (const particle of state.particles || []) {
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,' + Math.max(0, particle.life).toFixed(3) + ')';
    ctx.fill();
  }
  drawAim(ctx, state);
  drawScoreboard(ctx, state);
  drawPower(ctx, state);
  if (state.phase === 'over') {
    ctx.fillStyle = 'rgba(7,21,34,0.72)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = '#43e8b0';
    ctx.font = '900 58px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.winnerText, 640, 330);
    ctx.fillStyle = '#eef7ff';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText('Aurora ' + state.score.you + '  -  ' + state.score.rival + ' Ember', 640, 382);
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Press New match to play again', 640, 428);
    ctx.textAlign = 'left';
  }
}
