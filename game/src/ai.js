// The rival skip: reads the house, then calls a draw, a guard, a freeze or
// a take-out, with execution error set by the chosen difficulty.
import { SHEET, distanceToButton, scoreEnd } from './physics.js';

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
  const angle = Math.atan2(aimY - SHEET.centreY, dx) + gaussian() * level.aimError;
  const delivered = speed * (1 + gaussian() * level.error);
  return {
    vx: Math.cos(angle) * delivered,
    vy: Math.sin(angle) * delivered,
    spin,
    call,
    sweep: weight === 'draw' && Math.random() < 0.65,
  };
}
