// Stone physics: sliding friction, curl from rotation, and elastic collisions.
// Coordinates are canvas pixels. The house button is the scoring centre.

export const SHEET = {
  left: 54,
  right: 936,
  top: 74,
  bottom: 646,
  hackX: 142,
  centreY: 360,
  hogX: 548,
  backX: 922,
  houseX: 758,
  houseY: 360,
  houseRadius: 154,
  stoneRadius: 19,
};

export function makeStone(team, x, y) {
  return {
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0,
    angle: Math.random() * Math.PI * 2,
    moving: false,
    removed: false,
    touched: false,
    trail: [],
  };
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y - SHEET.houseY);
}

// Advance every live stone by dt seconds. `sweeping` names the one stone the
// brushes are working on: swept ice grips less, so the stone runs farther
// and its curl is held straighter, exactly the trade a skip calls for.
export function stepStones(stones, dt, sweeping) {
  const events = [];
  for (const stone of stones) {
    if (stone.removed) continue;
    const speed = speedOf(stone);
    if (speed < 2.2) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
      continue;
    }
    stone.moving = true;
    const swept = sweeping === stone;
    const friction = swept ? 44 : 52;
    // Curl: a rotating stone bends sideways, most as it slows down.
    const curlAccel = stone.spin * (swept ? 4 : 9) * Math.min(1, 190 / (speed + 60));
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    stone.vx += -uy * curlAccel * dt;
    stone.vy += ux * curlAccel * dt;
    const slowed = Math.max(0, speed - friction * dt);
    const scale = slowed / speed;
    stone.vx *= scale;
    stone.vy *= scale;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * 1.7;
    stone.spin *= Math.max(0, 1 - dt * 0.05);
    if (swept && speed > 40) {
      stone.trail.push({ x: stone.x, y: stone.y, life: 1 });
      if (stone.trail.length > 90) stone.trail.shift();
    }
  }

  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = SHEET.stoneRadius * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      // Equal masses: swap the velocity components along the line of centres,
      // keeping a little loss so hits feel like granite, not billiards.
      const aNormal = a.vx * nx + a.vy * ny;
      const bNormal = b.vx * nx + b.vy * ny;
      const impulse = (bNormal - aNormal) * 0.94;
      a.vx += impulse * nx;
      a.vy += impulse * ny;
      b.vx -= impulse * nx;
      b.vy -= impulse * ny;
      // Granite on granite: some rotation transfers, and the struck stone
      // picks up a little turn of its own from the off-centre contact.
      const spinSwap = (a.spin - b.spin) * 0.18;
      a.spin -= spinSwap;
      b.spin += spinSwap + (aNormal - bNormal) * 0.0012;
      a.touched = true;
      b.touched = true;
      const hitSpeed = Math.abs(bNormal - aNormal);
      if (hitSpeed > 24) events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: hitSpeed });
    }
  }

  for (const stone of stones) {
    if (stone.removed) continue;
    for (const mark of stone.trail) mark.life -= dt * 0.22;
    stone.trail = stone.trail.filter((mark) => mark.life > 0);
    const outSide = stone.y < SHEET.top + 8 || stone.y > SHEET.bottom - 8;
    const outBack = stone.x - SHEET.stoneRadius > SHEET.backX;
    const outFront = stone.x < SHEET.left + 4;
    if (outSide || outBack || outFront) {
      stone.removed = true;
      stone.moving = false;
      events.push({ type: 'out', team: stone.team });
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((stone) => !stone.removed && speedOf(stone) >= 2.2);
}

// Curling scoring: only stones in the house count, only the closest team
// scores, and it scores one per stone closer than the rival's best.
export function scoreEnd(stones) {
  const counting = stones
    .filter((stone) => !stone.removed && distanceToButton(stone) <= SHEET.houseRadius + SHEET.stoneRadius)
    .map((stone) => ({ team: stone.team, dist: distanceToButton(stone) }))
    .sort((a, b) => a.dist - b.dist);
  if (counting.length === 0) return { team: null, points: 0, counting };
  const winner = counting[0].team;
  const rivalBest = counting.find((entry) => entry.team !== winner);
  const limit = rivalBest ? rivalBest.dist : Infinity;
  const points = counting.filter((entry) => entry.team === winner && entry.dist < limit).length;
  return { team: winner, points, counting };
}

// Simulate a delivery without touching the real stones, for the aim preview.
export function previewPath(x, y, vx, vy, spin) {
  const ghost = makeStone('preview', x, y);
  ghost.vx = vx;
  ghost.vy = vy;
  ghost.spin = spin;
  const points = [];
  for (let step = 0; step < 420; step++) {
    stepStones([ghost], 1 / 60, null);
    if (step % 9 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (ghost.removed || speedOf(ghost) < 2.2) break;
  }
  return { points, restX: ghost.x, restY: ghost.y, removed: ghost.removed };
}
