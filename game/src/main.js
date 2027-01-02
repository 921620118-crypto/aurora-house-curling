// Match flow and input: aim, charge weight, deliver, sweep, alternate with
// the rival skip, score each end, and carry the hammer to the next one.
import { SHEET, makeStone, stepStones, anyMoving, scoreEnd, previewPath, speedOf } from './physics.js';
import { DIFFICULTIES, planAiShot, drawSpeed } from './ai.js';
import { drawScene, TEAM_STYLE } from './render.js';
import { playRelease, playHit, playSweepTick, playScore, setSoundEnabled } from './audio.js';

const canvas = document.getElementById('ice');
const ctx = canvas.getContext('2d');
const banner = document.getElementById('banner');
const params = new URLSearchParams(location.search);

const state = {
  stones: [],
  activeStone: null,
  phase: 'aim', // aim | charge | slide | ai-wait | end-done | over
  turn: 'you',
  hammer: 'rival',
  end: 1,
  totalEnds: 4,
  score: { you: 0, rival: 0 },
  thrown: { you: 0, rival: 0 },
  endResults: [],
  spin: -1,
  aimY: SHEET.houseY,
  power: 0,
  powerDir: 1,
  lastPower: 0.46,
  sweeping: false,
  preview: null,
  message: 'Aim, then hold to charge',
  callText: 'You throw first this end. Draw one into the house.',
  difficulty: 1,
  winnerText: '',
  aiTimer: 0,
  particles: [],
  tutorialStep: -1,
  sweepSoundAt: 0,
  deliveredTouched: false,
};

let mouseDown = false;
let spaceDown = false;
let touchSweep = false;
let bannerTimer = 0;

function showBanner(text, seconds) {
  banner.textContent = text;
  banner.hidden = false;
  bannerTimer = seconds || 2.4;
}

function otherTeam(team) {
  return team === 'you' ? 'rival' : 'you';
}

function firstThrower() {
  return otherTeam(state.hammer);
}

function startEnd() {
  state.stones = [];
  state.activeStone = null;
  state.thrown = { you: 0, rival: 0 };
  state.turn = firstThrower();
  state.phase = state.turn === 'you' ? 'aim' : 'ai-wait';
  state.aiTimer = 1.0;
  state.message = 'End ' + state.end + ' - ' + TEAM_STYLE[state.hammer].name + ' has hammer';
  state.callText = state.turn === 'you'
    ? 'You throw first. Set a guard or draw to the button.'
    : 'Ember throws first; you hold the hammer.';
  prepareStone();
  showBanner('End ' + state.end + ' of ' + state.totalEnds + ' - ' + TEAM_STYLE[state.hammer].name + ' hammer', 2.2);
}

function startMatch() {
  state.end = 1;
  state.score = { you: 0, rival: 0 };
  state.endResults = [];
  state.hammer = 'rival';
  startEnd();
}

// Place the next stone in the hack so the aim preview has something to show.
function prepareStone() {
  if (state.thrown[state.turn] >= 8) return;
  const stone = makeStone(state.turn, SHEET.hackX, SHEET.centreY);
  state.stones.push(stone);
  state.activeStone = stone;
  updatePreview();
}

function aimVelocity(power) {
  const speed = 150 + power * 560;
  const angle = Math.atan2(state.aimY - SHEET.centreY, SHEET.houseX - SHEET.hackX);
  return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, speed };
}

function updatePreview() {
  if (state.phase !== 'aim' && state.phase !== 'charge') {
    state.preview = null;
    return;
  }
  const power = state.phase === 'charge' ? state.power : state.lastPower;
  const velocity = aimVelocity(power);
  state.preview = previewPath(SHEET.hackX, SHEET.centreY, velocity.vx, velocity.vy, state.spin);
}

function deliver(vx, vy, spin, callText) {
  const stone = state.activeStone;
  if (!stone) return;
  stone.vx = vx;
  stone.vy = vy;
  stone.spin = spin;
  stone.touched = false;
  state.deliveredTouched = false;
  state.thrown[state.turn] += 1;
  state.phase = 'slide';
  state.preview = null;
  state.callText = callText;
  playRelease();
}

function playerDeliver() {
  const velocity = aimVelocity(state.power);
  state.lastPower = state.power;
  const weight = state.power < 0.52 ? 'draw weight' : state.power < 0.78 ? 'hit weight' : 'peel weight';
  state.message = 'Delivered at ' + weight + ' - hold to sweep';
  advanceTutorial(2);
  deliver(velocity.vx, velocity.vy, state.spin, 'Your stone is away. Sweep to hold the line.');
}

function aiDeliver() {
  const plan = planAiShot(state);
  state.lastPower = Math.min(1, Math.max(0, (Math.hypot(plan.vx, plan.vy) - 150) / 560));
  state.aiSweepPlan = plan.sweep;
  state.message = 'Ember calls: ' + plan.call;
  deliver(plan.vx, plan.vy, plan.spin, 'Ember skip calls ' + plan.call + '.');
}

function finishShot() {
  const stone = state.activeStone;
  // Hog-line rule: a stone that stops short without touching anything goes.
  if (stone && !stone.removed && !state.deliveredTouched && stone.x < SHEET.hogX) {
    stone.removed = true;
    showBanner('Hogged - stone removed', 1.8);
    state.message = 'Short of the hog line: removed';
  }
  state.activeStone = null;
  state.sweeping = false;
  if (state.thrown.you >= 8 && state.thrown.rival >= 8) {
    finishEnd();
    return;
  }
  state.turn = otherTeam(state.turn);
  if (state.thrown[state.turn] >= 8) state.turn = otherTeam(state.turn);
  state.phase = state.turn === 'you' ? 'aim' : 'ai-wait';
  state.aiTimer = 0.9;
  state.message = state.turn === 'you' ? 'Your stone - aim and charge' : 'Ember is reading the house';
  const standing = scoreEnd(state.stones);
  state.callText = standing.team
    ? TEAM_STYLE[standing.team].name + ' counting ' + standing.points + ' right now.'
    : 'House is empty. First counter takes the end.';
  prepareStone();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.endResults[state.end - 1] = result;
  if (result.team) {
    state.score[result.team] += result.points;
    showBanner(TEAM_STYLE[result.team].name + ' scores ' + result.points + ' in end ' + state.end, 3);
    playScore(result.points);
    state.hammer = otherTeam(result.team);
  } else {
    showBanner('Blank end - hammer stays with ' + TEAM_STYLE[state.hammer].name, 3);
  }
  state.phase = 'end-done';
  state.aiTimer = 3.2;
  state.message = 'End ' + state.end + ' complete';
  state.callText = 'Score: Aurora ' + state.score.you + ', Ember ' + state.score.rival + '.';
}

function nextEndOrMatch() {
  if (state.end >= state.totalEnds) {
    state.phase = 'over';
    if (state.score.you === state.score.rival) {
      // Extra end decides a tied match, hammer unchanged.
      state.totalEnds += 1;
      state.end += 1;
      showBanner('Tied - extra end!', 2.6);
      startEnd();
      return;
    }
    state.winnerText = state.score.you > state.score.rival ? 'AURORA WINS THE MATCH' : 'EMBER WINS THE MATCH';
    showBanner(state.winnerText, 4);
    return;
  }
  state.end += 1;
  startEnd();
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  state.aimY = Math.max(SHEET.top + 30, Math.min(SHEET.bottom - 30, point.y));
  if (state.phase === 'aim' || state.phase === 'charge') updatePreview();
  advanceTutorial(0);
});

canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  mouseDown = true;
  if (state.phase === 'aim' && state.turn === 'you') {
    state.phase = 'charge';
    state.power = 0;
    state.powerDir = 1;
  }
});

window.addEventListener('pointerup', () => {
  mouseDown = false;
  if (state.phase === 'charge') playerDeliver();
});

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === 'a' || key === 'arrowleft') state.spin = -1;
  if (key === 'd' || key === 'arrowright') state.spin = 1;
  if (key === 'a' || key === 'd' || key === 'arrowleft' || key === 'arrowright') advanceTutorial(1);
  if (key === 'w' || key === 'arrowup') state.aimY = Math.max(SHEET.top + 30, state.aimY - 14);
  if (key === 's' || key === 'arrowdown') state.aimY = Math.min(SHEET.bottom - 30, state.aimY + 14);
  if (key === 'r' && state.phase !== 'slide') startEnd();
  if (key === ' ') {
    event.preventDefault();
    spaceDown = true;
    if (state.phase === 'aim' && state.turn === 'you') {
      state.phase = 'charge';
      state.power = 0;
      state.powerDir = 1;
    }
  }
  if (state.phase === 'aim') updatePreview();
});

window.addEventListener('keyup', (event) => {
  if (event.key === ' ') {
    spaceDown = false;
    if (state.phase === 'charge') playerDeliver();
  }
});

document.getElementById('new-match').addEventListener('click', startMatch);

// Skip's calls: preset the line and weight, then hold and release to deliver.
function callShot(kind) {
  if (state.phase !== 'aim' || state.turn !== 'you') return;
  const standing = scoreEnd(state.stones);
  const rivalBest = state.stones
    .filter((stone) => !stone.removed && stone.team === 'rival')
    .sort((a, b) => Math.hypot(a.x - SHEET.houseX, a.y - SHEET.houseY) - Math.hypot(b.x - SHEET.houseX, b.y - SHEET.houseY))[0];
  if (kind === 'hit') {
    state.aimY = (rivalBest ? rivalBest.y : SHEET.houseY) + (state.spin < 0 ? 26 : -26);
    state.lastPower = 0.68;
    state.message = 'Hit called - hold, release at amber';
    state.callText = 'Take-out called on the Ember shot stone.';
  } else if (kind === 'guard') {
    state.aimY = SHEET.houseY - 54;
    state.spin = 1;
    state.lastPower = 0.38;
    state.message = 'Guard called - soft weight';
    state.callText = 'Guard in front of the house, then hide behind it.';
  } else {
    state.aimY = SHEET.houseY + (standing.team === 'rival' ? 34 : -20);
    state.lastPower = 0.47;
    state.message = 'Draw called - button weight';
    state.callText = 'Draw to the button, sweep to hold the line.';
  }
  updatePreview();
}
document.getElementById('shot-draw').addEventListener('click', () => callShot('draw'));
document.getElementById('shot-guard').addEventListener('click', () => callShot('guard'));
document.getElementById('shot-hit').addEventListener('click', () => callShot('hit'));
document.getElementById('difficulty').addEventListener('click', (event) => {
  state.difficulty = (state.difficulty + 1) % DIFFICULTIES.length;
  event.target.textContent = 'Rival: ' + DIFFICULTIES[state.difficulty].name;
  showBanner('Ember skip: ' + DIFFICULTIES[state.difficulty].name, 1.6);
});
document.getElementById('sound').addEventListener('click', (event) => {
  const on = event.target.textContent.endsWith('on');
  setSoundEnabled(!on);
  event.target.textContent = 'Sound: ' + (on ? 'off' : 'on');
});
const help = document.getElementById('help');
document.getElementById('help-toggle').addEventListener('click', () => { help.hidden = !help.hidden; });
document.getElementById('help-close').addEventListener('click', () => { help.hidden = true; });

// Touch controls: curl toggles and a big hold-to-sweep button.
document.getElementById('curl-in').addEventListener('click', () => { state.spin = -1; updatePreview(); });
document.getElementById('curl-out').addEventListener('click', () => { state.spin = 1; updatePreview(); });
const sweepButton = document.getElementById('sweep-hold');
sweepButton.addEventListener('pointerdown', (event) => { event.preventDefault(); touchSweep = true; });
for (const eventName of ['pointerup', 'pointerleave', 'pointercancel']) {
  sweepButton.addEventListener(eventName, () => { touchSweep = false; });
}

// Guided first end: four coach steps that advance as you actually play.
const TUTORIAL_STEPS = [
  'Tutorial 1/4: move the mouse or drag to aim. The dotted line is your stone\'s path.',
  'Tutorial 2/4: press A or D to choose the curl. Watch the preview bend.',
  'Tutorial 3/4: hold the mouse or Space to charge the weight, release to deliver. Green is draw weight.',
  'Tutorial 4/4: while it slides, hold to sweep. Brushing carries it farther and straighter.',
];
function showTutorialStep() {
  if (state.tutorialStep < 0) return;
  if (state.tutorialStep >= TUTORIAL_STEPS.length) {
    state.tutorialStep = -1;
    showBanner('Tutorial done - good curling!', 2.6);
    return;
  }
  state.callText = TUTORIAL_STEPS[state.tutorialStep];
  showBanner(TUTORIAL_STEPS[state.tutorialStep].split(':')[0], 2.2);
}
document.getElementById('tutorial').addEventListener('click', () => {
  startMatch();
  state.tutorialStep = 0;
  showTutorialStep();
});
function advanceTutorial(fromStep) {
  if (state.tutorialStep === fromStep) {
    state.tutorialStep += 1;
    showTutorialStep();
  }
}

// Seeded showcase scenes for screenshots: real stones, trails and scoreboard,
// arranged as a late-end house so every judging element is on screen.
function seedScene(kind) {
  state.end = kind === 'score' ? 4 : 3;
  state.score = { you: 3, rival: 2 };
  state.endResults = [
    { team: 'you', points: 2 },
    { team: 'rival', points: 1 },
    kind === 'score' ? { team: 'rival', points: 1 } : null,
  ];
  state.hammer = 'you';
  state.thrown = { you: 6, rival: 6 };
  state.turn = 'you';
  state.phase = kind === 'score' ? 'end-done' : 'slide';
  const placed = [
    ['you', SHEET.houseX - 18, SHEET.houseY - 26],
    ['rival', SHEET.houseX + 44, SHEET.houseY + 30],
    ['you', SHEET.houseX + 78, SHEET.houseY - 64],
    ['rival', SHEET.houseX - 96, SHEET.houseY + 58],
    ['you', SHEET.houseX - 150, SHEET.houseY - 108],
    ['rival', SHEET.houseX + 118, SHEET.houseY + 96],
    ['you', SHEET.hogX + 96, SHEET.houseY - 54],
    ['rival', SHEET.hogX + 150, SHEET.houseY + 118],
    ['rival', SHEET.houseX - 196, SHEET.houseY - 92],
    ['you', SHEET.houseX - 228, SHEET.houseY + 132],
  ];
  state.stones = placed.map(([team, x, y]) => makeStone(team, x, y));
  const runnerX = kind === 'takeout' ? SHEET.houseX - 215 : kind === 'sweep' ? SHEET.houseX - 300 : SHEET.houseX - 255;
  const runner = makeStone('you', runnerX, SHEET.houseY + 66);
  runner.vx = kind === 'takeout' ? 330 : 205;
  runner.vy = kind === 'takeout' ? -38 : -24;
  runner.spin = -1;
  for (let i = 0; i < 26; i++) {
    runner.trail.push({ x: runner.x - i * 13, y: runner.y + i * 2.4, life: 1 - i / 34 });
  }
  state.stones.push(runner);
  state.activeStone = runner;
  state.sweeping = true;
  state.particles = [];
  for (let i = 0; i < 22; i++) {
    state.particles.push({
      x: SHEET.houseX - 60 + Math.random() * 90,
      y: SHEET.houseY - 40 + Math.random() * 80,
      vx: 0, vy: 0, size: 1.6 + Math.random() * 2.6, life: 0.55 + Math.random() * 0.4,
    });
  }
  state.lastPower = kind === 'takeout' ? 0.68 : 0.47;
  state.message = kind === 'takeout' ? 'Hit weight' : 'Draw weight';
  state.callText = 'End ' + state.end + ': Aurora counting 1, hammer in hand, two stones left.';
  if (kind === 'score') {
    state.sweeping = false;
    runner.vx = 0;
    runner.vy = 0;
    state.message = 'Final end complete';
    state.callText = 'Aurora counting 1 with the hammer stone still to come.';
    showBanner('End 4 - Aurora counting 1', 99);
  } else {
    showBanner(kind === 'takeout' ? 'Take-out called - sweep!' : 'SWEEP! Hold the line', 99);
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) banner.hidden = true;
  }

  if (state.phase === 'charge') {
    state.power += state.powerDir * dt * 0.85;
    if (state.power >= 1) { state.power = 1; state.powerDir = -1; }
    if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
    updatePreview();
  }

  if (state.phase === 'ai-wait') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) aiDeliver();
  }
  if (state.phase === 'end-done' && !params.has('shot')) {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) nextEndOrMatch();
  }

  if (state.phase === 'slide' && !params.has('shot')) {
    const playerSweep = state.turn === 'you' && (mouseDown || spaceDown || touchSweep);
    const aiSweep = state.turn === 'rival' && state.aiSweepPlan && state.activeStone && speedOf(state.activeStone) > 90;
    state.sweeping = params.has('shot') ? state.sweeping : Boolean(playerSweep || aiSweep);
    if (state.sweeping && state.turn === 'you') advanceTutorial(3);
    if (state.sweeping && now - state.sweepSoundAt > 180 && !params.has('shot')) {
      state.sweepSoundAt = now;
      playSweepTick();
    }
    const subSteps = 3;
    for (let i = 0; i < subSteps; i++) {
      const events = stepStones(state.stones, dt / subSteps, state.sweeping ? state.activeStone : null);
      for (const event of events) {
        if (event.type === 'hit') {
          state.deliveredTouched = true;
          if (!params.has('shot')) playHit(event.strength);
          for (let i = 0; i < 16; i++) {
            const angle = Math.random() * Math.PI * 2;
            const burst = 30 + Math.random() * Math.min(150, event.strength);
            state.particles.push({
              x: event.x, y: event.y,
              vx: Math.cos(angle) * burst, vy: Math.sin(angle) * burst,
              size: 1.4 + Math.random() * 2.4, life: 0.9,
            });
          }
        }
      }
    }
    if (state.activeStone && state.activeStone.touched) state.deliveredTouched = true;
    if (!params.has('shot') && !anyMoving(state.stones)) finishShot();
  }

  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.92;
    particle.vy *= 0.92;
    particle.life -= dt * 1.6;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);

  drawScene(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}

// Exposed for headless tests and screenshot tooling.
window.__curling = { state, startMatch, startEnd, scoreEnd, drawSpeed, SHEET };

if (params.has('shot')) {
  // Screenshot scenes fill the frame with the sheet and scoreboard alone.
  document.getElementById('title-bar').style.display = 'none';
  document.getElementById('hint-bar').style.display = 'none';
  const shell = document.getElementById('rink-shell');
  shell.style.width = '1280px';
  shell.style.padding = '0';
  seedScene(params.get('shot'));
} else {
  startMatch();
}
requestAnimationFrame(frame);
