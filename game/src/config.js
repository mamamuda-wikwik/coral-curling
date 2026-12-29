// Coral Curling — shared constants: the sheet, the house, the two reef teams.
// The whole match is drawn top-down on one 1280x720 canvas, hack on the left,
// house on the right, so a stone's whole journey fits on screen at a glance.

export const W = 1280;
export const H = 720;

// Sheet geometry (pixels). The playing ice is a long pale lagoon-ice slab.
export const SHEET = { x: 70, y: 96, w: 1140, h: 528 };
export const HACK = { x: 168, y: 360 };          // where every stone is released
export const HOUSE = { x: 1046, y: 360 };        // centre of the target rings
export const RINGS = [148, 102, 58, 20];         // outer house ring to the button
export const STONE_R = 17;
export const HOG_X = 330;                        // hog line: stop short and it is gone
export const BACK_X = 1212;                      // back line behind the house

// Match shape: 4 ends, 6 stones a side per end, hammer throws last.
export const ENDS = 4;
export const STONES_PER_END = 6;

// Physics tuning, in pixels and seconds. Friction is a steady deceleration,
// curl is a sideways pull that grows as the stone slows (real curling feel),
// and sweeping polishes the ice: less friction, less curl, longer slide.
export const ICE = {
  friction: 190,       // px/s^2 — a draw to the button (878px) rests near power 0.63
  sweepFriction: 105,  // while the brush is working hard
  curlAccel: 68,       // max sideways acceleration at full spin, late slide
  sweepCurlScale: 0.35,
  restSpeed: 6,        // below this a stone is considered stopped
  bounce: 0.92,        // stone-on-stone restitution (granite is lively)
  wallBounce: 0.55,    // side boards of the sheet
};

// Throw weights. Power 0..1 maps to release speed; a draw to the button
// sits near 0.55, a firm takeout near 0.85, full house-clearing weight at 1.
export const THROW = { minSpeed: 260, maxSpeed: 760, drawPower: 0.63 }; // gold zone centre

// The two teams: warm coral against cool lagoon, readable at thumbnail size.
export const TEAMS = [
  { id: 0, name: 'CORAL', short: 'COR', main: '#ff6b35', dark: '#c2410c', light: '#ffb08a', glow: 'rgba(255,107,53,.55)' },
  { id: 1, name: 'LAGOON', short: 'LAG', main: '#0ea5b7', dark: '#0e7490', light: '#7fe3f0', glow: 'rgba(14,165,183,.55)' },
];

export const PALETTE = {
  deep: '#062a33', deep2: '#0a3d4a', ice: '#e8f6f8', iceEdge: '#bfe6ee',
  iceLine: 'rgba(14,116,144,.35)', ink: '#0b2e3a', paper: '#fff8ec',
  gold: '#f5b942', sand: '#f2d492',
};

// Shot names the callout banner uses, so a takeout feels like an event.
export const SHOT_WORDS = {
  draw: 'DRAW TO THE BUTTON', guard: 'GUARD UP', takeout: 'TAKEOUT!',
  double: 'DOUBLE TAKEOUT!', freeze: 'FROZEN ON', hogged: 'HOGGED — REMOVED',
  through: 'THROUGH THE HOUSE', blank: 'BLANK END',
};

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }

// Deterministic RNG (mulberry32) so ?seed= screenshots render identically.
// How far a stone sits from the button; Infinity once it leaves the house.
export function houseDistance(stone) {
  const d = dist(stone.x, stone.y, HOUSE.x, HOUSE.y);
  return d <= RINGS[0] + STONE_R ? d : Infinity;
}

// Curling scoring for one end: the team owning the closest stone scores
// one point for every stone of theirs nearer the button than the best
// opposing stone. Returns { team, points } or null for a blank end.
export function scoreEnd(stones) {
  const live = stones.filter((s) => s.live && houseDistance(s) < Infinity);
  if (!live.length) return null;
  const best = [Infinity, Infinity];
  for (const s of live) best[s.team] = Math.min(best[s.team], houseDistance(s));
  const winner = best[0] < best[1] ? 0 : 1;
  const points = live.filter((s) => s.team === winner && houseDistance(s) < best[1 - winner]).length;
  return points > 0 ? { team: winner, points } : null;
}

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
