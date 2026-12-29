// Coral Curling — game state machine, input, match flow and screenshot modes.
// You are CORAL (orange). LAGOON (teal) is the AI skip. Four ends, six stones
// a side, hammer throws last and passes to the team that did not score.

import {
  W, H, HACK, HOUSE, RINGS, STONE_R, ENDS, STONES_PER_END, THROW, TEAMS,
  SHOT_WORDS, clamp, makeRng, scoreEnd, houseDistance,
} from './config.js';
import { makeStone, stepStones, anyMoving, applyLines, speedOf, drawDistance } from './physics.js';
import { chooseShot, endRead } from './ai.js';
import {
  drawBackdrop, drawSheet, drawStone, drawTrail, drawBrush, drawAim,
  drawHud, drawBottomBar, drawBanner, drawMenu, drawGameOver,
} from './render.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shotMode = params.get('shot');
const rng = makeRng(seed * 7919 + 13);

const state = {
  phase: 'menu', // menu | aim | charging | sliding | aiThink | endScore | gameOver
  end: 1, ends: ENDS, stonesPerEnd: STONES_PER_END,
  score: [0, 0], endScores: [], hammer: 1, // LAGOON starts with hammer
  stones: [], stonesLeft: [STONES_PER_END, STONES_PER_END],
  turn: 0, thrownThisEnd: 0,
  aimAngle: 0, power: THROW.drawPower, spin: 0.8, chargeDir: 1,
  active: null, sweep: 0, trail: [], particles: [],
  message: '', subMessage: '', banner: '', bannerSub: '', bannerT: 0,
  aiTimer: 0, phaseTimer: 0, matchNumber: 0, lastKind: 'draw',
  mouse: { x: HOUSE.x, y: HOUSE.y, down: false, moved: 0 },
  keys: new Set(), time: 0, frozen: false,
};

function announce(text, sub = '') {
  state.banner = text; state.bannerSub = sub; state.bannerT = 2.4;
  statusEl.textContent = sub ? `${text}. ${sub}` : text;
}

function stonesLeftFor(team) {
  return STONES_PER_END - state.stones.filter((s) => s.team === team).length;
}

function refreshHud() {
  state.stonesLeft = [stonesLeftFor(0), stonesLeftFor(1)];
}

function startMatch() {
  state.matchNumber++;
  state.score = [0, 0]; state.endScores = []; state.end = 1; state.hammer = 1;
  sfx.ensureAudio(); sfx.hammerKnock();
  startEnd();
}

function startEnd() {
  state.stones = []; state.thrownThisEnd = 0; state.trail = []; state.particles = [];
  state.active = null; state.sweep = 0;
  // Non-hammer throws first, then teams alternate; hammer owns the last stone.
  state.turn = 1 - state.hammer;
  refreshHud();
  announce(`END ${state.end}`, `🔨 ${TEAMS[state.hammer].name} holds the hammer`);
  nextTurn();
}

function nextTurn() {
  refreshHud();
  if (state.thrownThisEnd >= STONES_PER_END * 2) { finishEnd(); return; }
  state.trail = [];
  if (state.turn === 0) {
    state.phase = 'aim';
    state.power = THROW.drawPower; state.spin = 0.8;
    state.aimAngle = Math.atan2(HOUSE.y - HACK.y, HOUSE.x - HACK.x);
    state.message = state.thrownThisEnd === STONES_PER_END * 2 - 1
      ? '🔨 Hammer stone — make it count!' : 'Your throw, CORAL.';
    state.subMessage = endRead(state.stones, 0);
  } else {
    state.phase = 'aiThink';
    state.aiTimer = shotMode ? 9999 : 1.15;
    state.message = 'LAGOON skip is reading the house…';
    state.subMessage = endRead(state.stones, 0);
  }
}

function throwStone(team, angle, power, spin, kind) {
  const stone = makeStone(team, HACK.x, HACK.y);
  const speed = THROW.minSpeed + (THROW.maxSpeed - THROW.minSpeed) * clamp(power, 0, 1);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin; stone.thrown = true; stone.moving = true;
  state.stones.push(stone);
  state.active = stone; state.lastKind = kind;
  state.thrownThisEnd++;
  state.phase = 'sliding'; state.sweep = 0; state.trail = [];
  state.message = team === 0 ? '🧹 SWEEP! Hold SPACE / mouse and scrub!' : 'LAGOON slides one in…';
  state.subMessage = kind === 'takeout' ? 'Takeout weight — watch the contact!' :
    kind === 'guard' ? 'Guard weight — it should stop short of the house.' :
      'Draw weight — sweep to stretch it, ease off to let it curl.';
  sfx.releaseWhoosh();
  refreshHud();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.phase = 'endScore'; state.phaseTimer = shotMode ? 9999 : 3.4;
  if (!result) {
    state.endScores.push('blank');
    announce(SHOT_WORDS.blank, `No score — ${TEAMS[state.hammer].name} keeps the hammer 🔨`);
    // Hammer stays with the same team after a blank end.
  } else {
    state.score[result.team] += result.points;
    state.endScores.push(`${TEAMS[result.team].short} +${result.points}`);
    announce(`${TEAMS[result.team].name} +${result.points}`,
      result.team === 0 ? 'You steal the end! Hammer passes to LAGOON 🔨' : 'LAGOON takes the end. Hammer is yours 🔨');
    sfx.scoreChime(result.points);
    state.hammer = 1 - result.team; // scoring team gives up the hammer
  }
  state.message = `End ${state.end} done — CORAL ${state.score[0]} · LAGOON ${state.score[1]}`;
  state.subMessage = state.end >= ENDS ? 'Final end complete.' : `End ${state.end + 1} coming up…`;
  refreshHud();
}

function afterEndScore() {
  if (state.end >= ENDS) {
    state.phase = 'gameOver';
    if (state.score[0] > state.score[1]) sfx.winFanfare();
    state.message = 'Match over.';
    state.subMessage = 'Click or press Enter to play again.';
  } else {
    state.end++;
    sfx.hammerKnock();
    startEnd();
  }
}

// ---- input -------------------------------------------------------------
function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (W / rect.width),
    y: (evt.clientY - rect.top) * (H / rect.height),
  };
}

canvas.addEventListener('pointermove', (evt) => {
  const p = canvasPos(evt);
  state.mouse.moved += Math.hypot(p.x - state.mouse.x, p.y - state.mouse.y);
  state.mouse.x = p.x; state.mouse.y = p.y;
  if (state.phase === 'aim' || state.phase === 'charging') {
    state.aimAngle = clamp(Math.atan2(p.y - HACK.y, Math.max(60, p.x - HACK.x)), -0.42, 0.42);
  }
});

canvas.addEventListener('pointerdown', (evt) => {
  sfx.ensureAudio();
  state.mouse.down = true;
  const p = canvasPos(evt); state.mouse.x = p.x; state.mouse.y = p.y;
  if (state.phase === 'menu' || state.phase === 'gameOver') { sfx.uiClick(); startMatch(); return; }
  if (state.phase === 'aim') beginCharge();
});

window.addEventListener('pointerup', () => {
  state.mouse.down = false;
  if (state.phase === 'charging') releaseThrow();
});

window.addEventListener('keydown', (evt) => {
  const key = evt.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) evt.preventDefault();
  if (evt.repeat) return;
  state.keys.add(key);
  sfx.ensureAudio();
  if (key === 'm') { state.subMessage = sfx.toggleMute() ? 'Sound off (M).' : 'Sound on (M).'; }
  if (key === 'r' && state.phase !== 'menu') startMatch();
  if (key === 'enter' && (state.phase === 'menu' || state.phase === 'gameOver')) startMatch();
  if (key === ' ' && state.phase === 'aim') beginCharge();
  if (key === 'a' || key === 'arrowleft') state.spin = clamp(state.spin + 0.2, -1, 1) || 0.2;
  if (key === 'd' || key === 'arrowright') state.spin = clamp(state.spin - 0.2, -1, 1) || -0.2;
  if (key === 'arrowup') state.aimAngle = clamp(state.aimAngle - 0.012, -0.42, 0.42);
  if (key === 'arrowdown') state.aimAngle = clamp(state.aimAngle + 0.012, -0.42, 0.42);
});

window.addEventListener('keyup', (evt) => {
  const key = evt.key.toLowerCase();
  state.keys.delete(key);
  if (key === ' ' && state.phase === 'charging') releaseThrow();
});

function beginCharge() {
  state.phase = 'charging';
  state.power = 0.08; state.chargeDir = 1;
  state.message = 'Charging weight… release to throw!';
  state.subMessage = 'Gold zone ≈ draw to the button · orange ≈ takeout.';
}

function releaseThrow() {
  const kind = state.power > 0.72 ? 'takeout' : state.power < 0.4 ? 'guard' : 'draw';
  throwStone(0, state.aimAngle, state.power, state.spin, kind);
}

// ---- simulation --------------------------------------------------------
let lastTickPower = 0;
function update(dt) {
  state.time += dt * 1000;
  if (state.bannerT > 0) state.bannerT -= dt;
  if (state.frozen) return;

  if (state.phase === 'charging') {
    state.power += state.chargeDir * dt * 0.85;
    if (state.power >= 1) { state.power = 1; state.chargeDir = -1; }
    if (state.power <= 0.05) { state.power = 0.05; state.chargeDir = 1; }
    if (Math.abs(state.power - lastTickPower) > 0.09) { lastTickPower = state.power; sfx.chargeTick(state.power); }
  }

  if (state.phase === 'aiThink') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const shot = chooseShot(state.stones, 1, stonesLeftFor(1), rng);
      throwStone(1, shot.angle, shot.power, shot.spin, shot.kind);
    }
  }

  if (state.phase === 'sliding') {
    // Sweep effort: holding space/mouse, boosted by scrubbing the mouse.
    const holding = state.mouse.down || state.keys.has(' ');
    const scrub = clamp(state.mouse.moved / 90, 0, 1);
    const target = holding ? clamp(0.55 + scrub * 0.7, 0, 1) : 0;
    state.sweep += (target - state.sweep) * Math.min(1, dt * 9);
    state.mouse.moved = 0;
    const events = [];
    const steps = 4;
    for (let i = 0; i < steps; i++) stepStones(state.stones, dt / steps, state.sweep, events);
    for (const e of events) {
      if (e.type === 'clack') { sfx.clack(e.strength); spawnSpray(e.x, e.y, 10 + e.strength * 16); }
      if (e.type === 'board') sfx.clack(0.15);
    }
    const active = state.active;
    if (active && active.live) {
      if (state.sweep > 0.25 && speedOf(active) > 40) {
        state.trail.push({ x: active.x, y: active.y });
        if (state.trail.length > 90) state.trail.shift();
        spawnSpray(active.x + 26, active.y, 2);
      }
      sfx.setRumble(speedOf(active) / 900);
      sfx.setSweep(state.sweep * 0.3);
    }
    if (!anyMoving(state.stones)) settleShot();
  } else {
    sfx.setRumble(0); sfx.setSweep(0);
  }

  if (state.phase === 'endScore') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) afterEndScore();
  }

  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.life -= dt * 1.6; }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function spawnSpray(x, y, n) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y, vx: (rng() * 2 - 1) * 90, vy: -rng() * 90 - 10,
      r: 1.4 + rng() * 2.6, life: 0.5 + rng() * 0.6,
    });
  }
}

function settleShot() {
  const thrown = state.active;
  const before = state.stones.filter((s) => s.live).length;
  const removed = applyLines(state.stones, thrown);
  const hogged = removed.some((r) => r.reason === 'hogged');
  const through = removed.some((r) => r.reason === 'through' && r.stone === thrown);
  const knockedOut = removed.filter((r) => r.stone !== thrown).length;
  const inHouse = thrown && thrown.live && houseDistance(thrown) < Infinity;
  const shotStone = state.stones.filter((s) => s.live && houseDistance(s) < Infinity)
    .sort((a, b) => houseDistance(a) - houseDistance(b))[0];
  if (hogged) { announce(SHOT_WORDS.hogged, 'It never crossed the hog line.'); sfx.sadSlide(); }
  else if (through) { announce(SHOT_WORDS.through, 'Too much weight — out the back.'); sfx.sadSlide(); }
  else if (knockedOut >= 2) { announce(SHOT_WORDS.double, 'Two stones cleared in one hit!'); }
  else if (knockedOut === 1) { announce(SHOT_WORDS.takeout, 'Clean contact, stone removed.'); }
  else if (inHouse && shotStone === thrown) {
    announce(houseDistance(thrown) < RINGS[3] + STONE_R ? '🎯 ON THE BUTTON!' : SHOT_WORDS.draw,
      `${TEAMS[thrown.team].name} sits shot stone.`);
  } else if (state.lastKind === 'guard' && thrown && thrown.live) {
    announce(SHOT_WORDS.guard, 'A sentry in front of the house.');
  }
  void before;
  state.active = null; state.sweep = 0;
  state.turn = 1 - state.turn;
  nextTurn();
}

// ---- drawing -----------------------------------------------------------
function draw() {
  const t = state.time;
  drawBackdrop(ctx, t);
  drawSheet(ctx);
  drawTrail(ctx, state.trail);
  const shotStone = state.stones.filter((s) => s.live && houseDistance(s) < Infinity)
    .sort((a, b) => houseDistance(a) - houseDistance(b))[0];
  // Stones in the hack while aiming, then every live stone on the sheet.
  if (state.phase === 'aim' || state.phase === 'charging') {
    const rest = drawDistance(state.power, THROW.minSpeed, THROW.maxSpeed);
    const restX = HACK.x + Math.cos(state.aimAngle) * rest;
    const restY = HACK.y + Math.sin(state.aimAngle) * rest
      + (state.spin >= 0 ? -1 : 1) * Math.abs(state.spin) * 46;
    drawAim(ctx, state.aimAngle, state.power, state.spin, restX, clamp(restY, 130, 590), t);
    drawStone(ctx, { team: 0, x: HACK.x, y: HACK.y, angle: t * 0.001, id: 0.42 }, true);
  }
  for (const s of state.stones) if (s.live) drawStone(ctx, s, s === shotStone && state.phase !== 'sliding');
  // Brush ahead of the sliding stone while sweeping.
  if (state.phase === 'sliding' && state.active && state.active.live && state.sweep > 0.12) {
    const a = state.active;
    const sp = Math.max(1, speedOf(a));
    const bx = a.x + (a.vx / sp) * 44, by = a.y + (a.vy / sp) * 44;
    drawBrush(ctx, bx, by, Math.atan2(a.vy, a.vx), state.sweep, t, state.particles);
  } else if (state.particles.length) {
    drawBrush(ctx, -200, -200, 0, 0, t, state.particles);
  }
  drawHud(ctx, state);
  drawBottomBar(ctx, state);
  drawBanner(ctx, state.banner, state.bannerSub, Math.min(1, state.bannerT));
  if (state.phase === 'menu') drawMenu(ctx, state, t);
  if (state.phase === 'gameOver') drawGameOver(ctx, state);
}

let lastNow = performance.now();
function frame(now) {
  const dt = clamp((now - lastNow) / 1000, 0, 0.05);
  lastNow = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

// ---- deterministic screenshot scenes (?shot=menu|aim|sweep|house|score) --
// Each scene is a real game state rendered by the same code paths, frozen
// at its best moment so the cover shows sheet, house, both teams, brush
// trail, end, hammer and score in one glance.
function placeStone(team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y);
  s.angle = angle; s.thrown = true;
  state.stones.push(s);
  return s;
}

function setupShot(name) {
  state.frozen = true;
  state.end = 3; state.score = [4, 3]; state.hammer = 0;
  state.endScores = ['COR +2', 'LAG +3'];
  state.message = 'Your throw, CORAL.';
  state.subMessage = 'You sit 1 — guard the shot stone.';
  // A lived-in house: counters from both teams around the button + guards.
  placeStone(0, HOUSE.x - 14, HOUSE.y - 18, 0.4);
  placeStone(1, HOUSE.x + 52, HOUSE.y + 30, 1.9);
  placeStone(0, HOUSE.x + 88, HOUSE.y - 62, 2.6);
  placeStone(1, HOUSE.x - 96, HOUSE.y + 58, 0.9);
  placeStone(1, HOUSE.x - 196, HOUSE.y - 8, 1.4);   // LAGOON guard
  placeStone(0, HOUSE.x - 238, HOUSE.y + 66, 2.1);  // CORAL guard
  state.thrownThisEnd = 6;
  refreshHud();

  if (name === 'menu' || name === 'start') {
    state.phase = 'menu';
    state.banner = ''; state.bannerT = 0;
  } else if (name === 'sweep' || name === 'play') {
    state.phase = 'sliding'; state.sweep = 0.95;
    const slider = placeStone(0, 640, 318, 1.2);
    slider.vx = 330; slider.vy = -26; slider.spin = 0.8; slider.moving = true;
    state.active = slider;
    state.trail = [];
    for (let i = 0; i <= 26; i++) {
      const k = i / 26;
      state.trail.push({ x: 300 + k * 330, y: 356 - k * 34 - Math.sin(k * 5.2) * 7 });
    }
    for (let i = 0; i < 26; i++) {
      state.particles.push({
        x: 668 + rng() * 46 - 12, y: 300 + rng() * 44 - 22,
        vx: 0, vy: 0, r: 1.6 + rng() * 2.8, life: 0.45 + rng() * 0.55,
      });
    }
    state.message = '🧹 SWEEP! Hold SPACE / mouse and scrub!';
    state.subMessage = 'Sweeping stretches the slide and straightens the curl.';
    state.banner = 'SWEEP!'; state.bannerSub = 'Brush hard to carry it to the house'; state.bannerT = 2;
    state.power = 0.66; // draw weight, needle in the gold zone
  } else if (name === 'house') {
    state.phase = 'aim'; state.power = 0.63; state.spin = -0.8;
    state.aimAngle = -0.035;
    state.banner = '🎯 ON THE BUTTON!'; state.bannerSub = 'CORAL sits shot stone'; state.bannerT = 2;
    placeStone(1, HOUSE.x + 24, HOUSE.y - 96, 3.1);
    placeStone(0, HOUSE.x - 58, HOUSE.y + 92, 1.1);
    state.thrownThisEnd = 8; refreshHud();
  } else if (name === 'score' || name === 'end') {
    state.phase = 'endScore'; state.end = 4; state.score = [6, 3]; state.hammer = 1;
    state.endScores = ['COR +2', 'LAG +3', 'COR +2'];
    state.banner = 'CORAL +2'; state.bannerSub = 'You take the end! Hammer passes to LAGOON 🔨';
    state.bannerT = 2;
    state.message = 'End 4 done — CORAL 6 · LAGOON 3';
    state.subMessage = 'Final end complete.';
    placeStone(0, HOUSE.x + 30, HOUSE.y + 74, 0.2);
    state.thrownThisEnd = 12; refreshHud();
  } else { // aim — the cover: aim line, ghost rest spot, full HUD
    state.phase = 'aim'; state.power = 0.63; state.spin = 0.8; // cover scene
    state.aimAngle = -0.028;
    state.banner = ''; state.bannerT = 0;
  }
  state.time = 4200;
}

if (shotMode) setupShot(shotMode);
else {
  state.phase = 'menu';
  state.message = 'Welcome to the lagoon sheet.';
  state.subMessage = 'Click or press Enter to play.';
  // A few display stones behind the menu so first paint already shows curling.
  placeStone(0, HOUSE.x - 14, HOUSE.y - 18, 0.4);
  placeStone(1, HOUSE.x + 52, HOUSE.y + 30, 1.9);
  placeStone(1, HOUSE.x - 196, HOUSE.y - 8, 1.4);
  refreshHud();
}
requestAnimationFrame(frame);
