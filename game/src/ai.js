// Mistridge Rush — the five AI rivals. Each follows the racing line with its own
// lateral offset, brakes for corners by reading the curvature ahead, and gets a
// rubber band so the field stays bunched: stragglers gain a little, leaders ease off.
import { CFG, clamp, angleDiff } from './config.js';

export class AIController {
  constructor(car, track, rng) {
    this.car = car;
    this.track = track;
    this.rng = rng;
    this.ai = car.def.ai;
    this.wobble = 0;      // steering noise, re-rolled a few times a second
    this.wobbleT = 0;
    this.targetSpeed = 300;
    this.driftHold = 0;   // once a drift starts, hold it through the corner
  }

  // Returns an input object like the player's, plus a drift flag on hairpins.
  input(dt, playerProgress) {
    const car = this.car, track = this.track;
    this.wobbleT -= dt;
    if (this.wobbleT <= 0) {
      this.wobbleT = 0.25 + this.rng() * 0.3;
      this.wobble = (this.rng() - 0.5) * (1 - this.ai.skill) * 1.6;
    }
    // Look ahead along the racing line; further ahead when fast.
    const look = 60 + Math.abs(car.speed) * 0.28;
    const ahead = track.pointAtS(car.s + look, this.ai.offset);
    const want = Math.atan2(ahead[1] - car.y, ahead[0] - car.x);
    const diff = angleDiff(want, car.angle) + this.wobble;

    // Corner speed: read the curvature over the next stretch and slow for it.
    const aheadIdx = track.indexAt(car.s + 130);
    const curv = track.curv[aheadIdx];
    let cornerSpeed = 540;
    if (curv > 0.55) cornerSpeed = 195;       // hairpin
    else if (curv > 0.30) cornerSpeed = 260;  // sweeper
    else if (curv > 0.14) cornerSpeed = 380;  // kink

    // Rubber band: keep the race tight around the player.
    const gap = playerProgress - car.progress;
    let band = 1;
    if (gap > 500) band = 1.13;        // player far ahead: AI hurries
    else if (gap > 150) band = 1.05;
    else if (gap < -500) band = 0.90;  // AI far ahead: eases off
    else if (gap < -150) band = 0.96;

    this.targetSpeed = Math.min(cornerSpeed * band, CFG.maxSpeed * car.def.top);

    const inp = { up: false, down: false, left: false, right: false, drift: false };
    if (car.speed < this.targetSpeed) inp.up = true;
    if (car.speed > this.targetSpeed + 25) inp.down = true;
    if (diff > 0.06) inp.right = true;
    else if (diff < -0.06) inp.left = true;
    // Drift the hairpins: faster through, at the cost of a slide. Once started,
    // hold it for ~half a second so the slide actually shows.
    if (this.driftHold > 0) {
      this.driftHold -= dt;
      inp.drift = true;
    } else if (curv > 0.45 && Math.abs(diff) > 0.12 && car.speed > 130 && this.ai.aggression > 0.75) {
      inp.drift = true;
      this.driftHold = 0.55;
    }
    // Stuck or spun: back up a touch, then carry on.
    if (Math.abs(car.speed) < 12 && car.raceTime > 2) inp.up = true;
    return inp;
  }
}

// The player car driven by the same brain — used to stage screenshots and to
// fast-forward the race for the finish shot, so every staged frame is a real
// race the game's own code actually drove.
export class AutoDriver extends AIController {
  constructor(car, track, rng) {
    super(car, track, rng);
    this.ai = { skill: 0.93, aggression: 0.9, offset: 6 };
  }
  input(dt) {
    return super.input(dt, this.car.progress); // no rubber band vs itself
  }
}
