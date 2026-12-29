// The LAGOON skip: reads the house, picks a shot (draw, guard, takeout,
// freeze), and throws it with human-ish error that shrinks late in an end.
// Returns { angle, power, spin, kind } for the throw from the hack.

import { HACK, HOUSE, RINGS, STONE_R, THROW, ICE, clamp, houseDistance, dist } from './config.js';

// Release speed whose friction slide covers `distance` pixels, as power 0..1.
function powerForDistance(distance) {
  const v = Math.sqrt(2 * ICE.friction * Math.max(40, distance));
  return clamp((v - THROW.minSpeed) / (THROW.maxSpeed - THROW.minSpeed), 0.05, 1);
}

function aimAt(x, y) { return Math.atan2(y - HACK.y, x - HACK.x); }

export function chooseShot(stones, team, stonesLeft, rng) {
  const mine = stones.filter((s) => s.live && s.team === team);
  const theirs = stones.filter((s) => s.live && s.team !== team);
  const inHouse = (list) => list.filter((s) => houseDistance(s) < Infinity)
    .sort((a, b) => houseDistance(a) - houseDistance(b));
  const myBest = inHouse(mine)[0];
  const theirBest = inHouse(theirs)[0];
  const lastStone = stonesLeft <= 1;
  // Error budget: steadier with the hammer stone, shakier early.
  const err = lastStone ? 0.012 : 0.022;
  const wobble = () => (rng() * 2 - 1) * err;
  const powerWobble = () => (rng() * 2 - 1) * (lastStone ? 0.018 : 0.03);
  const spinPick = () => (rng() < 0.5 ? -1 : 1) * (0.55 + rng() * 0.4);

  // Opponent sits shot stone: take it out if it is exposed, else draw around.
  if (theirBest && (!myBest || houseDistance(theirBest) < houseDistance(myBest))) {
    const guard = theirs.find((s) => s.x < theirBest.x - 60 && Math.abs(s.y - theirBest.y) < 46);
    if (!guard && rng() < 0.82) {
      const d = dist(HACK.x, HACK.y, theirBest.x, theirBest.y);
      return {
        kind: 'takeout', angle: aimAt(theirBest.x, theirBest.y) + wobble() * 0.6,
        power: clamp(powerForDistance(d + 260) + powerWobble(), 0.1, 1), spin: spinPick() * 0.35,
      };
    }
    // Freeze onto their stone or draw to the other side of the button.
    const side = theirBest.y <= HOUSE.y ? 1 : -1;
    const tx = HOUSE.x - 8, ty = HOUSE.y + side * 44;
    return {
      kind: 'freeze', angle: aimAt(tx, ty) + wobble(),
      power: clamp(powerForDistance(dist(HACK.x, HACK.y, tx, ty)) + powerWobble(), 0.05, 1),
      spin: side > 0 ? -0.8 : 0.8,
    };
  }

  // We hold shot stone: guard it early, add a second counter late.
  if (myBest && stonesLeft > 2 && rng() < 0.6) {
    const gx = HOUSE.x - RINGS[0] - 78, gy = myBest.y + (rng() * 30 - 15);
    return {
      kind: 'guard', angle: aimAt(gx, gy) + wobble(),
      power: clamp(powerForDistance(dist(HACK.x, HACK.y, gx, gy)) + powerWobble(), 0.05, 1),
      spin: spinPick(),
    };
  }

  // Open house or adding counters: draw toward the button, offset a touch
  // so stones do not stack on one exact spot every time.
  const tx = HOUSE.x + (rng() * 56 - 28);
  const ty = HOUSE.y + (rng() * 72 - 36);
  return {
    kind: 'draw', angle: aimAt(tx, ty) + wobble(),
    power: clamp(powerForDistance(dist(HACK.x, HACK.y, tx, ty)) + powerWobble(), 0.05, 1),
    spin: spinPick(),
  };
}

// Difficulty knob for a rematch: later matches, the skip misses less.
export function skipForm(matchNumber) {
  return clamp(1 - matchNumber * 0.06, 0.55, 1);
}

// A one-line read of the end for the HUD ticker, from the player's seat.
export function endRead(stones, playerTeam) {
  const live = stones.filter((s) => s.live && houseDistance(s) < Infinity)
    .sort((a, b) => houseDistance(a) - houseDistance(b));
  if (!live.length) return 'House is open — draw one in close.';
  const shot = live[0];
  const counters = live.filter((s) => s.team === shot.team &&
    houseDistance(s) < (live.find((t) => t.team !== shot.team) ? houseDistance(live.find((t) => t.team !== shot.team)) : Infinity)).length;
  if (shot.team === playerTeam) return `You sit ${counters} — guard the shot stone.`;
  return `LAGOON sits ${counters} — take it out or draw around.`;
}
