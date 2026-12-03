// Mistridge Rush — arcade car physics. One car, player or AI: position, heading,
// speed along the heading plus a lateral slide that makes drifting feel like
// drifting. Off the asphalt the car bogs down; scrape the edge and it sparks.
import { CFG, clamp, angleDiff } from './config.js';

export class Car {
  constructor(def, track, gridSlot) {
    this.def = def;
    this.track = track;
    this.gridSlot = gridSlot;
    // Grid: two columns just PAST the start line, on the start straight, so the
    // opening is a proper straight and nobody has to turn on the first metre.
    const row = Math.floor(gridSlot / 2), col = gridSlot % 2;
    const ahead = 34 + row * 30;
    const [x, y, a] = track.pointAtS(ahead, col === 0 ? -13 : 13);
    this.x = x; this.y = y; this.angle = a;
    this.speed = 0; this.slide = 0;
    this.s = ahead;                 // arc distance along the lap
    this.idx = track.indexAt(this.s);   // nearest spline sample
    this.dist = 0;                      // distance from centreline
    this.lap = 1;
    this.nextCp = 0;                    // next checkpoint index to hit
    this.finished = false;
    this.finishTime = 0;
    this.lapStart = 0;
    this.lastLap = 0;
    this.bestLap = 0;
    this.progress = 0;                  // lap * length + s, for ranking
    this.drifting = false;
    this.braking = false;
    this.offTrack = false;
    this.scraping = false;
    this.spin = 0;                      // spin-out timer after a bad drift
    this.raceTime = 0;
  }

  resetToGrid() {
    const fresh = new Car(this.def, this.track, this.gridSlot);
    Object.assign(this, fresh);
  }

  // input: { up, down, left, right, drift } — all booleans.
  update(dt, input, raceTime) {
    this.raceTime = raceTime;
    const def = this.def;
    const top = CFG.maxSpeed * def.top;
    const accel = CFG.accel * def.accel;

    this.braking = !!input.down && this.speed > 20;
    this.drifting = !!input.drift && Math.abs(this.speed) > 120 && this.spin <= 0;

    if (this.spin > 0) {
      this.spin -= dt;
      this.speed *= Math.max(0, 1 - 2.2 * dt);
    } else if (input.up) {
      this.speed += accel * dt;
    } else if (input.down) {
      this.speed -= (this.speed > 30 ? CFG.brake : CFG.reverseAccel) * dt;
    }
    // Drag + rolling resistance.
    const drag = CFG.drag + (this.offTrack ? CFG.offDrag : 0);
    this.speed -= this.speed * drag * dt;
    if (this.offTrack && this.speed > CFG.offMaxSpeed) this.speed = Math.max(CFG.offMaxSpeed, this.speed - 400 * dt);
    this.speed = clamp(this.speed, -CFG.maxReverse, top);

    // Steering: less bite at very low speed, more while drifting.
    const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    const speedFactor = clamp(Math.abs(this.speed) / 230, 0, 1);
    const turn = CFG.turnRate * (this.drifting ? CFG.driftTurn : 1) * def.grip * speedFactor;
    this.angle += steer * turn * dt * (this.speed >= 0 ? 1 : -1);

    // Drift: heading swings, the car slides sideways; hold it too long and it spins.
    if (this.drifting) {
      this.slide += steer * 260 * dt;
      this.slide = clamp(this.slide, -170, 170);
      if (Math.abs(this.slide) > 150) { this.spin = 0.9; this.slide = 0; }
    }
    const decay = this.drifting ? CFG.driftGrip : CFG.grip;
    this.slide *= Math.exp(-decay * dt);

    const px = Math.cos(this.angle), py = Math.sin(this.angle);
    this.x += (px * this.speed - py * this.slide) * dt;
    this.y += (py * this.speed + px * this.slide) * dt;

    // Where am I relative to the road?
    const near = this.track.nearest(this.x, this.y, this.idx);
    this.idx = near.idx;
    this.dist = near.dist;
    const half = this.track.halfWidthAt(this.idx);
    this.offTrack = this.dist > half + 2;
    this.scraping = false;
    if (this.dist > half + 26) {
      // Shoved back onto the verge, speed scrubbed, sparks fly.
      const p = this.track.pointAt(this.idx);
      const nx = (this.x - p[0]) / this.dist, ny = (this.y - p[1]) / this.dist;
      this.x = p[0] + nx * (half + 26);
      this.y = p[1] + ny * (half + 26);
      this.speed *= CFG.wallBounce;
      this.slide *= 0.4;
      this.scraping = true;
    }
    this.s = this.track.sAt(this.idx);
  }

  // Lap / checkpoint bookkeeping. Call after update(); returns 'lap' | 'finish' | null.
  checkLine(prevS) {
    if (this.finished) return null;
    const L = this.track.length;
    // Crossed the start line forward (s wrapped from ~L to ~0)?
    const crossed = prevS > L * 0.92 && this.s < L * 0.08;
    if (crossed) {
      if (this.nextCp >= this.track.checkpoints.length) {
        const lapTime = this.raceTime - this.lapStart;
        this.lastLap = lapTime;
        if (!this.bestLap || lapTime < this.bestLap) this.bestLap = lapTime;
        this.lap++;
        this.nextCp = 0;
        this.lapStart = this.raceTime;
        if (this.lap > CFG.LAPS) {
          this.finished = true;
          this.finishTime = this.raceTime;
          // Straighten out: no sliding off the road after the line.
          this.slide = 0;
          this.speed *= 0.5;
          return 'finish';
        }
        return 'lap';
      }
      // Cut the course: crossed the line without the checkpoints — lap not counted.
      this.nextCp = 0;
      return null;
    }
    // Hit the next checkpoint?
    const cp = this.track.checkpoints[this.nextCp];
    if (cp !== undefined) {
      const d = Math.abs(this.idx - cp);
      const wrapped = Math.min(d, this.track.count - d);
      if (wrapped < 14) this.nextCp++;
    }
    return null;
  }

  get kmh() { return Math.round(Math.abs(this.speed) * CFG.kmh); }

  updateProgress() {
    if (this.finished) {
      // Rank finished cars purely by finish time: the post-finish coast must
      // not let a later finisher overtake an earlier one on distance.
      this.progress = (CFG.LAPS + 1) * this.track.length + 100000 - this.finishTime * 10;
      return;
    }
    const lapDone = Math.min(this.lap, CFG.LAPS + 1) - 1;
    this.progress = lapDone * this.track.length + this.s;
  }
}
