// All drawing: the lagoon-ice sheet from above, the house rings, granite
// stones with team handles, the brush and its swept trail, aim guide,
// weight meter, HUD (end, hammer, score), menu and end-of-match panels.

import { W, H, SHEET, HACK, HOUSE, RINGS, STONE_R, HOG_X, BACK_X, TEAMS, PALETTE, clamp, makeRng } from './config.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

// Pre-rendered ice texture: pebble speckle + soft sheen bands, drawn once.
let iceCanvas = null;
function iceTexture() {
  if (iceCanvas) return iceCanvas;
  iceCanvas = document.createElement('canvas');
  iceCanvas.width = SHEET.w; iceCanvas.height = SHEET.h;
  const c = iceCanvas.getContext('2d');
  const grad = c.createLinearGradient(0, 0, SHEET.w, SHEET.h);
  grad.addColorStop(0, '#f2fbfc'); grad.addColorStop(0.5, '#dff2f5'); grad.addColorStop(1, '#cdeaf1');
  c.fillStyle = grad; c.fillRect(0, 0, SHEET.w, SHEET.h);
  const rng = makeRng(20261229);
  for (let i = 0; i < 5200; i++) {
    const x = rng() * SHEET.w, y = rng() * SHEET.h, r = 0.7 + rng() * 1.7;
    c.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(120,190,205,.28)';
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  for (let i = 0; i < 7; i++) {
    c.fillStyle = 'rgba(255,255,255,.10)';
    c.beginPath();
    c.ellipse(rng() * SHEET.w, rng() * SHEET.h, 150 + rng() * 220, 26 + rng() * 40, -0.35, 0, Math.PI * 2);
    c.fill();
  }
  return iceCanvas;
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export function drawBackdrop(c, t) {
  const grad = c.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0a4252'); grad.addColorStop(0.55, PALETTE.deep); grad.addColorStop(1, '#041e26');
  c.fillStyle = grad; c.fillRect(0, 0, W, H);
  // Palm silhouettes + drifting lagoon sparkles frame the tropical sheet.
  const rng = makeRng(77);
  for (let i = 0; i < 90; i++) {
    const x = rng() * W, y = rng() * H;
    if (x > SHEET.x - 14 && x < SHEET.x + SHEET.w + 14 && y > SHEET.y - 14 && y < SHEET.y + SHEET.h + 14) continue;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.001 + i * 1.7));
    c.fillStyle = `rgba(127,227,240,${0.25 * tw})`;
    c.beginPath(); c.arc(x, y, 1.6, 0, Math.PI * 2); c.fill();
  }
  drawPalm(c, 36, 716, 1, t); drawPalm(c, 1248, 716, -1, t);
  drawPalm(c, 1206, 84, -0.7, t); drawPalm(c, 66, 84, 0.7, t);
}

function drawPalm(c, x, y, flip, t) {
  c.save(); c.translate(x, y); c.scale(flip, 1);
  c.strokeStyle = 'rgba(6,60,52,.85)'; c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(10, -52, 26, -92); c.stroke();
  c.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    const a = -0.25 - i * 0.42 + Math.sin(t * 0.0009 + i) * 0.03;
    c.beginPath(); c.moveTo(26, -92);
    c.quadraticCurveTo(26 + Math.cos(a) * 44, -92 + Math.sin(a) * 44 - 12,
      26 + Math.cos(a) * 78, -92 + Math.sin(a) * 78 + 20);
    c.stroke();
  }
  c.restore();
}

export function drawSheet(c) {
  // Wooden deck + shadow under the ice slab.
  c.fillStyle = 'rgba(0,0,0,.35)';
  roundRect(c, SHEET.x - 10, SHEET.y - 4, SHEET.w + 20, SHEET.h + 22, 26); c.fill();
  const deck = c.createLinearGradient(0, SHEET.y - 14, 0, SHEET.y + SHEET.h + 14);
  deck.addColorStop(0, '#8a5a33'); deck.addColorStop(1, '#6b4222');
  c.fillStyle = deck;
  roundRect(c, SHEET.x - 14, SHEET.y - 14, SHEET.w + 28, SHEET.h + 28, 26); c.fill();
  c.save();
  roundRect(c, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 16); c.clip();
  c.drawImage(iceTexture(), SHEET.x, SHEET.y);
  drawHouse(c);
  drawSheetLines(c);
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 2;
  roundRect(c, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 16); c.stroke();
}

function drawHouse(c) {
  const ringColours = ['#0ea5b7', '#ffffff', '#ff6b35', '#ffffff'];
  for (let i = 0; i < RINGS.length; i++) {
    c.beginPath(); c.arc(HOUSE.x, HOUSE.y, RINGS[i], 0, Math.PI * 2);
    c.fillStyle = ringColours[i]; c.globalAlpha = i === 1 || i === 3 ? 0.92 : 0.82; c.fill();
    c.globalAlpha = 1;
    c.strokeStyle = 'rgba(11,46,58,.35)'; c.lineWidth = 1.5; c.stroke();
  }
  // The button: a little gold sun at the centre of the rings.
  c.beginPath(); c.arc(HOUSE.x, HOUSE.y, 7, 0, Math.PI * 2);
  c.fillStyle = PALETTE.gold; c.fill();
  c.strokeStyle = '#b97e14'; c.lineWidth = 2; c.stroke();
  c.fillStyle = 'rgba(11,46,58,.55)';
  c.font = `700 13px ${FONT}`; c.textAlign = 'center';
  c.fillText('THE HOUSE', HOUSE.x, HOUSE.y + RINGS[0] + 24);
}

function drawSheetLines(c) {
  c.strokeStyle = PALETTE.iceLine; c.lineWidth = 2;
  // Centre line hack to house, tee line through the button.
  c.setLineDash([10, 8]);
  c.beginPath(); c.moveTo(SHEET.x + 24, HOUSE.y); c.lineTo(HOUSE.x + RINGS[0] + 30, HOUSE.y); c.stroke();
  c.setLineDash([]);
  c.beginPath(); c.moveTo(HOUSE.x, SHEET.y + 18); c.lineTo(HOUSE.x, SHEET.y + SHEET.h - 18); c.stroke();
  // Hog line (must cross) and back line (must not pass).
  c.strokeStyle = 'rgba(194,65,12,.75)'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(HOG_X, SHEET.y + 10); c.lineTo(HOG_X, SHEET.y + SHEET.h - 10); c.stroke();
  c.strokeStyle = 'rgba(11,46,58,.6)';
  c.beginPath(); c.moveTo(BACK_X, SHEET.y + 10); c.lineTo(BACK_X, SHEET.y + SHEET.h - 10); c.stroke();
  c.fillStyle = 'rgba(194,65,12,.9)'; c.font = `700 12px ${FONT}`; c.textAlign = 'center';
  c.save(); c.translate(HOG_X - 10, HOUSE.y); c.rotate(-Math.PI / 2); c.fillText('HOG LINE', 0, 0); c.restore();
  // The hack: two foot blocks the thrower pushes from.
  c.fillStyle = '#334155';
  roundRect(c, HACK.x - 34, HACK.y - 26, 22, 14, 4); c.fill();
  roundRect(c, HACK.x - 34, HACK.y + 12, 22, 14, 4); c.fill();
  c.fillStyle = 'rgba(11,46,58,.55)'; c.font = `700 12px ${FONT}`;
  c.fillText('HACK', HACK.x - 23, HACK.y + 52);
}

// One granite stone: speckled grey body, polished running band, and the
// team-coloured handle that slowly turns with the stone's spin.
export function drawStone(c, s, highlighted) {
  const team = TEAMS[s.team];
  c.save(); c.translate(s.x, s.y);
  c.fillStyle = 'rgba(11,46,58,.28)';
  c.beginPath(); c.ellipse(3, 6, STONE_R, STONE_R * 0.82, 0, 0, Math.PI * 2); c.fill();
  const body = c.createRadialGradient(-6, -7, 3, 0, 0, STONE_R + 2);
  body.addColorStop(0, '#f4f6f7'); body.addColorStop(0.55, '#c3ccd1'); body.addColorStop(1, '#7d8a91');
  c.beginPath(); c.arc(0, 0, STONE_R, 0, Math.PI * 2); c.fillStyle = body; c.fill();
  c.strokeStyle = 'rgba(51,65,85,.55)'; c.lineWidth = 1.4; c.stroke();
  const rng = makeRng(1000 + s.team * 131 + Math.round(s.id * 997));
  c.fillStyle = 'rgba(71,85,105,.5)';
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2, r = 4 + rng() * (STONE_R - 6);
    c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, 1.1, 0, Math.PI * 2); c.fill();
  }
  // Team ring + handle bar, rotating with spin so curl reads visually.
  c.beginPath(); c.arc(0, 0, STONE_R - 4.5, 0, Math.PI * 2);
  c.strokeStyle = team.main; c.lineWidth = 4.5; c.stroke();
  c.save(); c.rotate(s.angle);
  c.fillStyle = team.dark;
  roundRect(c, -11, -3.4, 22, 6.8, 3.4); c.fill();
  c.fillStyle = team.light;
  roundRect(c, -11, -3.4, 22, 2.6, 1.3); c.fill();
  c.restore();
  c.beginPath(); c.arc(0, 0, 3.4, 0, Math.PI * 2); c.fillStyle = team.main; c.fill();
  if (highlighted) {
    c.beginPath(); c.arc(0, 0, STONE_R + 6, 0, Math.PI * 2);
    c.strokeStyle = PALETTE.gold; c.lineWidth = 3; c.setLineDash([7, 6]); c.stroke(); c.setLineDash([]);
  }
  c.restore();
}

// The swept trail: a polished, lighter ribbon of ice the brush has worked,
// fading behind the stone. Drawn under stones, over the sheet.
export function drawTrail(c, trail) {
  if (trail.length < 2) return;
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 1; i < trail.length; i++) {
    const p = trail[i], q = trail[i - 1];
    const fade = i / trail.length;
    c.strokeStyle = `rgba(255,255,255,${0.10 + fade * 0.38})`;
    c.lineWidth = 10 + fade * 16;
    c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(p.x, p.y); c.stroke();
  }
  c.restore();
}

// The brush itself, scrubbing side to side just ahead of the sliding stone,
// with spray particles when the sweeping is hard.
export function drawBrush(c, x, y, angle, effort, t, particles) {
  c.save(); c.translate(x, y); c.rotate(angle);
  const scrub = Math.sin(t * 0.045) * (4 + effort * 9);
  c.translate(0, scrub);
  c.strokeStyle = '#8a5a33'; c.lineWidth = 5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, 0); c.lineTo(-64, -52); c.stroke();
  c.fillStyle = '#f5b942';
  roundRect(c, -7, -24, 14, 48, 6); c.fill();
  c.fillStyle = '#fff3d6';
  for (let i = -20; i <= 20; i += 5) { c.fillRect(-6, i, 12, 2.4); }
  c.strokeStyle = 'rgba(146,64,14,.6)'; c.lineWidth = 1.6;
  roundRect(c, -7, -24, 14, 48, 6); c.stroke();
  c.restore();
  for (const p of particles) {
    c.fillStyle = `rgba(255,255,255,${clamp(p.life, 0, 1) * 0.85})`;
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill();
  }
}

// Aim guide: dotted line from the hack, a ghost stone at the predicted
// resting spot for the current weight, and a curl arrow showing spin.
export function drawAim(c, angle, power, spin, restX, restY, t) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  c.save();
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.setLineDash([4, 12]);
  c.lineDashOffset = -(t * 0.06) % 16;
  c.beginPath(); c.moveTo(HACK.x + dx * 30, HACK.y + dy * 30);
  c.lineTo(restX, restY); c.stroke(); c.setLineDash([]);
  c.beginPath(); c.arc(restX, restY, STONE_R, 0, Math.PI * 2);
  c.fillStyle = 'rgba(255,107,53,.20)'; c.fill();
  c.strokeStyle = TEAMS[0].main; c.lineWidth = 2.5; c.stroke();
  c.fillStyle = 'rgba(11,46,58,.8)'; c.font = `700 12px ${FONT}`; c.textAlign = 'center';
  c.fillText('RESTS HERE', restX, restY - STONE_R - 9);
  // Curl arrow beside the hack.
  const dir = spin >= 0 ? -1 : 1;
  c.strokeStyle = PALETTE.gold; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath();
  c.arc(HACK.x + 52, HACK.y + dir * 44, 20, dir > 0 ? Math.PI * 0.9 : -Math.PI * 0.9,
    dir > 0 ? Math.PI * 1.75 : -Math.PI * 1.75, dir < 0);
  c.stroke();
  c.fillStyle = '#8a5a00'; c.font = `800 13px ${FONT}`;
  c.fillText(spin >= 0 ? 'CURL ◀' : 'CURL ▶', HACK.x + 52, HACK.y + dir * 84);
  c.restore();
}

// Top HUD: title, END n/4, the hammer holder, both scores, stones left as
// little pips, and the one-line read of the end. Always on screen, so every
// screenshot carries end + hammer + score as the bounty asks.
export function drawHud(c, state) {
  c.save();
  c.fillStyle = 'rgba(4,30,38,.82)';
  roundRect(c, 70, 14, 1140, 66, 16); c.fill();
  c.strokeStyle = 'rgba(127,227,240,.4)'; c.lineWidth = 1.5; c.stroke();
  c.textAlign = 'left';
  c.fillStyle = PALETTE.paper; c.font = `900 27px ${FONT}`;
  c.fillText('🌴 CORAL CURLING', 92, 46);
  c.fillStyle = 'rgba(255,248,236,.65)'; c.font = `600 13px ${FONT}`;
  c.fillText('Tropical Ice Championship', 94, 68);
  // End + hammer pill in the middle.
  c.fillStyle = 'rgba(255,255,255,.10)';
  roundRect(c, 452, 24, 376, 46, 23); c.fill();
  c.textAlign = 'center'; c.fillStyle = PALETTE.paper; c.font = `900 21px ${FONT}`;
  const hammerTeam = TEAMS[state.hammer];
  c.fillText(`END ${state.end} / ${state.ends}   🔨 HAMMER: ${hammerTeam.name}`, 640, 54);
  // Scores right, each with stones-remaining pips underneath.
  drawScoreBox(c, 856, 0, state);
  drawScoreBox(c, 1032, 1, state);
  c.restore();
}

function drawScoreBox(c, x, teamId, state) {
  const team = TEAMS[teamId];
  c.fillStyle = team.dark;
  roundRect(c, x, 22, 158, 50, 12); c.fill();
  c.fillStyle = '#ffffff'; c.textAlign = 'left'; c.font = `900 19px ${FONT}`;
  c.fillText(team.name, x + 12, 45);
  c.textAlign = 'right'; c.font = `900 30px ${FONT}`;
  c.fillText(String(state.score[teamId]), x + 146, 58);
  const left = state.stonesLeft[teamId];
  for (let i = 0; i < state.stonesPerEnd; i++) {
    c.beginPath(); c.arc(x + 16 + i * 17, 63, 5.5, 0, Math.PI * 2);
    c.fillStyle = i < left ? team.light : 'rgba(255,255,255,.18)';
    c.fill();
  }
  if (state.hammer === teamId) {
    c.fillStyle = PALETTE.gold; c.font = `900 15px ${FONT}`; c.textAlign = 'left';
    c.fillText('🔨', x + 118, 40);
  }
}

// Bottom bar: contextual instructions + weight meter + spin selector.
export function drawBottomBar(c, state) {
  c.save();
  c.fillStyle = 'rgba(4,30,38,.82)';
  roundRect(c, 70, 640, 1140, 66, 16); c.fill();
  c.strokeStyle = 'rgba(127,227,240,.4)'; c.lineWidth = 1.5; c.stroke();
  c.textAlign = 'left'; c.fillStyle = PALETTE.paper; c.font = `700 19px ${FONT}`;
  c.fillText(state.message, 92, 672);
  c.fillStyle = 'rgba(255,248,236,.6)'; c.font = `600 13px ${FONT}`;
  c.fillText(state.subMessage, 92, 694);
  // Weight meter: draw / takeout zones marked, needle at current power.
  const mx = 800, my = 656, mw = 380, mh = 20;
  c.fillStyle = 'rgba(255,255,255,.14)'; roundRect(c, mx, my, mw, mh, 10); c.fill();
  const zones = [[0, 0.5, '#7fe3f0'], [0.5, 0.74, '#f5b942'], [0.74, 1, '#ff6b35']];
  for (const [a, b, col] of zones) {
    c.fillStyle = col; c.globalAlpha = 0.75;
    roundRect(c, mx + a * mw, my, (b - a) * mw, mh, 10); c.fill(); c.globalAlpha = 1;
  }
  c.fillStyle = '#ffffff';
  const px = mx + clamp(state.power, 0, 1) * mw;
  c.beginPath(); c.moveTo(px, my - 7); c.lineTo(px - 7, my - 18); c.lineTo(px + 7, my - 18); c.closePath(); c.fill();
  c.fillRect(px - 2, my - 4, 4, mh + 8);
  c.fillStyle = PALETTE.paper; c.font = `800 13px ${FONT}`; c.textAlign = 'right';
  c.fillText('WEIGHT', mx - 12, my + 15);
  c.textAlign = 'center';
  c.font = `700 11px ${FONT}`; c.fillStyle = 'rgba(255,248,236,.75)';
  c.fillText('GUARD', mx + 0.25 * mw, my + mh + 18);
  c.fillText('DRAW', mx + 0.62 * mw, my + mh + 18);
  c.fillText('TAKEOUT', mx + 0.87 * mw, my + mh + 18);
  c.restore();
}

// Big centre banner for shot calls and end results.
export function drawBanner(c, text, sub, alpha) {
  if (!text || alpha <= 0) return;
  c.save(); c.globalAlpha = clamp(alpha, 0, 1);
  c.textAlign = 'center'; c.lineJoin = 'round';
  c.font = `900 54px ${FONT}`;
  c.lineWidth = 10; c.strokeStyle = 'rgba(4,30,38,.85)';
  c.strokeText(text, W / 2, 196);
  c.fillStyle = PALETTE.gold; c.fillText(text, W / 2, 196);
  if (sub) {
    c.font = `700 22px ${FONT}`; c.lineWidth = 6;
    c.strokeText(sub, W / 2, 230);
    c.fillStyle = '#ffffff'; c.fillText(sub, W / 2, 230);
  }
  c.restore();
}

export function drawMenu(c, state, t) {
  c.save();
  c.fillStyle = 'rgba(4,30,38,.62)'; c.fillRect(0, 0, W, H);
  const bob = Math.sin(t * 0.002) * 5;
  c.textAlign = 'center';
  c.font = `900 84px ${FONT}`; c.lineWidth = 14; c.strokeStyle = 'rgba(4,30,38,.9)';
  c.strokeText('🌴 CORAL CURLING', W / 2, 218 + bob);
  const grad = c.createLinearGradient(340, 0, 940, 0);
  grad.addColorStop(0, '#ffb08a'); grad.addColorStop(0.5, '#f5b942'); grad.addColorStop(1, '#7fe3f0');
  c.fillStyle = grad; c.fillText('🌴 CORAL CURLING', W / 2, 218 + bob);
  c.font = `700 25px ${FONT}`; c.fillStyle = '#ffffff';
  c.fillText('Curling on lagoon ice — out-draw, out-sweep and out-think the LAGOON skip.', W / 2, 262);
  c.fillStyle = 'rgba(6,42,51,.88)';
  roundRect(c, 330, 292, 620, 238, 20); c.fill();
  c.strokeStyle = 'rgba(127,227,240,.5)'; c.lineWidth = 2; c.stroke();
  c.textAlign = 'left'; c.font = `600 20px ${FONT}`; c.fillStyle = PALETTE.paper;
  const lines = [
    '🖱  Move mouse — aim the line      A / D — set the curl',
    '🎯  Hold mouse or SPACE — charge the weight, release to throw',
    '🧹  While it slides: hold SPACE / mouse + scrub — SWEEP!',
    '     Sweeping stretches the slide and straightens the curl.',
    '🔨  4 ends · 6 stones each · hammer throws last · closest scores',
    '🏆  Beat LAGOON over 4 ends. M mutes, R restarts.',
  ];
  lines.forEach((line, i) => c.fillText(line, 366, 336 + i * 34));
  const pulse = 0.75 + 0.25 * Math.sin(t * 0.006);
  c.textAlign = 'center'; c.font = `900 30px ${FONT}`;
  c.fillStyle = `rgba(245,185,66,${pulse})`;
  c.fillText(state.matchNumber > 0 ? '▶  CLICK OR PRESS ENTER — REMATCH' : '▶  CLICK OR PRESS ENTER TO PLAY', W / 2, 592);
  c.restore();
}

export function drawGameOver(c, state) {
  c.save();
  c.fillStyle = 'rgba(4,30,38,.66)'; c.fillRect(0, 0, W, H);
  const won = state.score[0] > state.score[1];
  const tied = state.score[0] === state.score[1];
  c.textAlign = 'center';
  c.font = `900 72px ${FONT}`; c.lineWidth = 12; c.strokeStyle = 'rgba(4,30,38,.9)';
  const title = tied ? '🤝 HONOURS EVEN' : won ? '🏆 CORAL WINS!' : '🌊 LAGOON WINS';
  c.strokeText(title, W / 2, 268);
  c.fillStyle = won ? PALETTE.gold : '#7fe3f0'; c.fillText(title, W / 2, 268);
  c.font = `900 44px ${FONT}`; c.fillStyle = '#ffffff';
  c.fillText(`CORAL ${state.score[0]} — ${state.score[1]} LAGOON`, W / 2, 336);
  c.font = `600 21px ${FONT}`; c.fillStyle = 'rgba(255,248,236,.85)';
  c.fillText(state.endScores.map((e, i) => `End ${i + 1}: ${e}`).join('   ·   '), W / 2, 386);
  c.fillText(won ? 'The reef erupts. The skip demands a rematch…' :
    tied ? 'A blank last end could not split you. One more?' :
      'The LAGOON skip bows. Run it back, champion.', W / 2, 430);
  c.font = `900 28px ${FONT}`; c.fillStyle = PALETTE.gold;
  c.fillText('▶  CLICK OR PRESS ENTER — PLAY AGAIN', W / 2, 512);
  c.restore();
}
