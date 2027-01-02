// The rival skip: reads the house, then calls a draw, a guard, a freeze or
// a take-out, with execution error set by the chosen difficulty.
import { SHEET, distanceToButton, scoreEnd, makeStone, stepStones, anyMoving } from './physics.js';

export const DIFFICULTIES = [
  { name: 'Rookie', error: 0.085, aimError: 0.035 },
  { name: 'Club', error: 0.045, aimError: 0.018 },
  { name: 'Champion', error: 0.02, aimError: 0.008 },
];

function gaussian() {
  return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
}

// Speed that friction alone would spend travelling `distance` pixels.
// Matches the unswept friction in physics.js, with a small allowance for curl.
export function drawSpeed(distance) {
  return Math.sqrt(2 * 52 * Math.max(0, distance)) * 1.015;
}

// Simulate one candidate delivery on cloned stones and grade the house it
// leaves: counting points dominate, then shot-stone distance and guards.
function evaluateCandidate(state, vx, vy, spin) {
  const clones = state.stones
    .filter((stone) => !stone.removed && !(stone.team === 'rival' && stone.x === SHEET.hackX && stone.y === SHEET.centreY))
    .map((stone) => {
      const copy = makeStone(stone.team, stone.x, stone.y);
      copy.spin = stone.spin;
      return copy;
    });
  const delivered = makeStone('rival', SHEET.hackX, SHEET.centreY);
  delivered.vx = vx;
  delivered.vy = vy;
  delivered.spin = spin;
  clones.push(delivered);
  for (let step = 0; step < 1400 && anyMoving(clones); step++) {
    stepStones(clones, 1 / 60, null);
  }
  if (!delivered.touched && delivered.x < SHEET.hogX) delivered.removed = true;
  const result = scoreEnd(clones);
  let grade = 0;
  if (result.team === 'rival') grade += result.points * 100;
  if (result.team === 'you') grade -= result.points * 100;
  const bestMine = clones
    .filter((stone) => !stone.removed && stone.team === 'rival')
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  if (bestMine) grade -= Math.min(60, distanceToButton(bestMine) * 0.22);
  const guards = clones.filter(
    (stone) => !stone.removed && stone.team === 'rival' && stone.x > SHEET.hogX && stone.x < SHEET.houseX - SHEET.houseRadius,
  ).length;
  grade += guards * 7;
  if (delivered.removed) grade -= 26;
  return grade;
}

export function planAiShot(state) {
  const level = DIFFICULTIES[state.difficulty];
  const stones = state.stones.filter((stone) => !stone.removed);
  const mine = stones.filter((stone) => stone.team === 'rival');
  const theirs = stones.filter((stone) => stone.team === 'you');
  const standing = scoreEnd(stones);
  const thrown = state.thrown.rival;
  const lastStone = thrown === 7;
  let targetX = SHEET.houseX;
  let targetY = SHEET.houseY;
  let weight = 'draw';
  let call = 'draw to the button';

  const bestTheirs = theirs
    .filter((stone) => distanceToButton(stone) <= SHEET.houseRadius + SHEET.stoneRadius)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  const bestMine = mine
    .filter((stone) => distanceToButton(stone) <= SHEET.houseRadius + SHEET.stoneRadius)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  const guardTheirs = theirs.find(
    (stone) => stone.x > SHEET.hogX && stone.x < SHEET.houseX - SHEET.houseRadius && Math.abs(stone.y - SHEET.houseY) < 70,
  );

  if (bestTheirs && standing.team === 'you' && (lastStone || standing.points >= 2 || Math.random() < 0.72)) {
    // Take-out: strike the counting stone full enough to remove it.
    targetX = bestTheirs.x;
    targetY = bestTheirs.y;
    weight = 'hit';
    call = lastStone ? 'hammer take-out' : 'take-out on the shot stone';
  } else if (bestMine && standing.team === 'rival' && !lastStone && Math.random() < 0.55) {
    // Guard the counting stone so the next draw has to curl around cover.
    targetX = bestMine.x - 190;
    targetY = bestMine.y + (bestMine.y < SHEET.houseY ? -34 : 34);
    weight = 'guard';
    call = 'guard in front of the house';
  } else if (guardTheirs && Math.random() < 0.5) {
    // Come around the guard and sit behind it.
    targetX = SHEET.houseX - 46;
    targetY = guardTheirs.y + (guardTheirs.y < SHEET.houseY ? 62 : -62);
    call = 'draw around the guard';
  } else if (bestTheirs && Math.random() < 0.45) {
    // Freeze onto the rival stone, too close to remove cleanly.
    targetX = bestTheirs.x - SHEET.stoneRadius * 2 - 4;
    targetY = bestTheirs.y;
    call = 'freeze on the shot stone';
  } else {
    // Plain draw, shaded to the open side of the button.
    const shade = bestMine ? (bestMine.y < SHEET.houseY ? 52 : -52) : (Math.random() < 0.5 ? -38 : 38);
    targetX = SHEET.houseX + (Math.random() * 36 - 18);
    targetY = SHEET.houseY + shade * Math.random();
    call = thrown === 0 ? 'opening draw' : 'draw for shot';
  }

  const dx = targetX - SHEET.hackX;
  const dy = targetY - SHEET.centreY;
  const distance = Math.hypot(dx, dy);
  let speed = drawSpeed(distance);
  if (weight === 'hit') speed = Math.max(speed * 1.34, drawSpeed(distance + 240));
  if (weight === 'guard') speed = drawSpeed(distance) * 0.985;

  // Choose the turn that curls toward the target line, then aim off for it.
  const spin = dy >= 0 ? -1 : 1;
  const curlAllowance = weight === 'hit' ? 10 : 30;
  const aimY = targetY + spin * curlAllowance;
  const baseAngle = Math.atan2(aimY - SHEET.centreY, dx);
  // The skip reads the ice: try nearby lines and weights in simulation and
  // keep the best house, then execution error is applied on top. Rookie
  // skips search a coarse grid, champions a fine one.
  const spreads = state.difficulty === 0 ? [0, 0.012] : state.difficulty === 1 ? [-0.01, 0, 0.01] : [-0.014, -0.007, 0, 0.007, 0.014];
  const weights = state.difficulty === 0 ? [0.97, 1.03] : [0.95, 0.985, 1, 1.02, 1.05];
  let best = null;
  for (const spread of spreads) {
    for (const factor of weights) {
      const candidateAngle = baseAngle + spread;
      const candidateSpeed = speed * factor;
      const vx = Math.cos(candidateAngle) * candidateSpeed;
      const vy = Math.sin(candidateAngle) * candidateSpeed;
      const grade = evaluateCandidate(state, vx, vy, spin);
      if (!best || grade > best.grade) best = { grade, angle: candidateAngle, speed: candidateSpeed };
    }
  }
  const angle = best.angle + gaussian() * level.aimError;
  const delivered = best.speed * (1 + gaussian() * level.error);
  return {
    vx: Math.cos(angle) * delivered,
    vy: Math.sin(angle) * delivered,
    spin,
    call,
    sweep: weight === 'draw' && Math.random() < 0.65,
  };
}
