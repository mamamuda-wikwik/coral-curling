// Stone physics: ice friction, late curl from spin, sweeping that polishes
// the line, elastic stone-on-stone collisions for takeouts, sheet boards,
// and the hog/back/side lines that remove stones from play.

import { SHEET, STONE_R, HOG_X, BACK_X, ICE, clamp } from './config.js';

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 0, angle: 0,
    live: true, moving: false, thrown: false, touched: false, id: Math.random(),
  };
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Advance every stone one fixed step. `sweep` is 0..1 brush effort applied
// to the currently sliding thrown stone; events collect clacks for audio.
export function stepStones(stones, dt, sweep, events) {
  for (const s of stones) {
    if (!s.live) continue;
    const speed = speedOf(s);
    if (speed < ICE.restSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    s.moving = true;
    const ux = s.vx / speed, uy = s.vy / speed;
    const sweeping = sweep > 0 && s.thrown && !s.touched;
    const friction = sweeping ? ICE.friction + (ICE.sweepFriction - ICE.friction) * sweep : ICE.friction;
    // Curl: sideways pull perpendicular to travel, strongest as speed fades,
    // direction set by the spin chosen at release. Sweeping straightens it.
    const lateFactor = clamp(1.25 - speed / 520, 0.12, 1);
    let curl = s.spin * ICE.curlAccel * lateFactor;
    if (sweeping) curl *= 1 - (1 - ICE.sweepCurlScale) * sweep;
    const px = -uy, py = ux; // left of travel; positive spin curls left
    s.vx += (px * curl - ux * friction) * dt;
    s.vy += (py * curl - uy * friction) * dt;
    if (speedOf(s) < ICE.restSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 2.2;
    // Side boards of the sheet.
    const top = SHEET.y + STONE_R, bottom = SHEET.y + SHEET.h - STONE_R;
    if (s.y < top) { s.y = top; s.vy = Math.abs(s.vy) * ICE.wallBounce; events.push({ type: 'board', s }); }
    if (s.y > bottom) { s.y = bottom; s.vy = -Math.abs(s.vy) * ICE.wallBounce; events.push({ type: 'board', s }); }
  }
  collide(stones, events);
}

// Equal-mass elastic collisions with a touch of energy loss: a centre hit
// transfers almost all momentum (the takeout), a glancing hit deflects both.
function collide(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.live) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.live) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = STONE_R * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along >= 0) continue; // already separating
      const impulse = -(1 + ICE.bounce) * along / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.touched = true; b.touched = true;
      a.moving = speedOf(a) >= ICE.restSpeed;
      b.moving = speedOf(b) >= ICE.restSpeed;
      // A struck stone picks up a whisper of spin from the contact.
      b.spin = clamp(b.spin + (a.vx * ny - a.vy * nx) * 0.0006, -1, 1);
      events.push({ type: 'clack', strength: clamp(-along / 420, 0.08, 1), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => s.live && speedOf(s) >= ICE.restSpeed);
}

// Once everything stops, apply the lines: a thrown stone that never crossed
// the hog line untouched is removed, and anything past the back line is out.
// Returns a list of { stone, reason } so the caller can banner the call.
export function applyLines(stones, thrownStone) {
  const removed = [];
  for (const s of stones) {
    if (!s.live) continue;
    if (s.x - STONE_R > BACK_X) { s.live = false; removed.push({ stone: s, reason: 'through' }); }
  }
  if (thrownStone && thrownStone.live && !thrownStone.touched && thrownStone.x + STONE_R < HOG_X) {
    thrownStone.live = false;
    removed.push({ stone: thrownStone, reason: 'hogged' });
  }
  return removed;
}

// Predict a resting spot for a straight draw of given power: integrate the
// same friction the stepper uses, so the aim guide's weight hint is honest.
export function drawDistance(power, minSpeed, maxSpeed) {
  const v = minSpeed + (maxSpeed - minSpeed) * power;
  return (v * v) / (2 * ICE.friction);
}
