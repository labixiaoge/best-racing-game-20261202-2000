// Mistridge Rush — the track. A closed Catmull-Rom spline through a serpentine
// ridge: start straight, right sweeper, three hairpins folding down the slope,
// then the narrow valley bridge along the top, back down the west side.
// The whole loop is one non-intersecting curve, 1280x720, drawn in one screen.
import { CFG, clamp } from './config.js';

// Control points in driving order, start line at points[0] heading east.
const POINTS = [
  [150, 600], [500, 600], [900, 600], [1100, 585], [1160, 520], [1150, 470],
  [1000, 465], [650, 470], [480, 465], [430, 400], [440, 350], [600, 340],
  [900, 340], [1040, 335], [1090, 270], [1080, 215], [900, 205], [500, 210],
  [220, 210], [160, 280], [150, 450],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export class Track {
  constructor() {
    // Sample the spline densely and evenly by arc length.
    const raw = [];
    const n = POINTS.length;
    const SEG = 40;
    for (let i = 0; i < n; i++) {
      const p0 = POINTS[(i - 1 + n) % n], p1 = POINTS[i], p2 = POINTS[(i + 1) % n], p3 = POINTS[(i + 2) % n];
      for (let j = 0; j < SEG; j++) raw.push(catmullRom(p0, p1, p2, p3, j / SEG));
    }
    // Resample to even spacing (~4px apart).
    this.pts = [];
    let acc = 0;
    this.pts.push(raw[0]);
    for (let i = 1; i < raw.length; i++) {
      const dx = raw[i][0] - raw[i - 1][0], dy = raw[i][1] - raw[i - 1][1];
      acc += Math.hypot(dx, dy);
      if (acc >= 4) { this.pts.push(raw[i]); acc = 0; }
    }
    this.count = this.pts.length;
    // Cumulative arc length and per-point tangent angle.
    this.s = new Float32Array(this.count + 1);
    this.ang = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) {
      const a = this.pts[i], b = this.pts[(i + 1) % this.count];
      this.s[i + 1] = this.s[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
      this.ang[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
    }
    this.length = this.s[this.count];
    // Curvature ahead: how sharply the road turns over the next 90px.
    this.curv = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) {
      let d = this.ang[(i + 22) % this.count] - this.ang[i];
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.curv[i] = Math.abs(d);
    }
    // Checkpoints at 1/4, 1/2, 3/4 of the lap (anti-cutting) + start line at 0.
    this.checkpoints = [0.25, 0.5, 0.75].map((f) => Math.floor(f * this.count));
    // Bridge: the top leg (y ~ 205-215, spline fraction ~0.72-0.86) is narrower.
    this.bridge = { from: 0.70, to: 0.88 };
  }

  // s in px along the lap -> sample index
  indexAt(s) {
    const t = ((s % this.length) + this.length) % this.length;
    let lo = 0, hi = this.count;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (this.s[mid] < t) lo = mid + 1; else hi = mid; }
    return clamp(lo, 0, this.count - 1);
  }

  pointAt(idx) { return this.pts[((idx % this.count) + this.count) % this.count]; }
  angleAt(idx) { return this.ang[((idx % this.count) + this.count) % this.count]; }
  sAt(idx) { return this.s[((idx % this.count) + this.count) % this.count]; }

  isBridge(idx) {
    const f = idx / this.count;
    return f >= this.bridge.from && f <= this.bridge.to;
  }
  halfWidthAt(idx) { return this.isBridge(idx) ? CFG.bridgeHalf : CFG.roadHalf; }

  // Nearest sample to (x, y), searching a window around a hint index (cars move
  // a few samples per frame, so the window stays tiny and cheap).
  nearest(x, y, hint) {
    const W = 48;
    let best = hint, bestD = Infinity;
    for (let k = -W; k <= W; k++) {
      const i = ((hint + k) % this.count + this.count) % this.count;
      const p = this.pts[i];
      const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return { idx: best, dist: Math.sqrt(bestD) };
  }

  // Point at arc distance s with a lateral offset (positive = left of travel).
  pointAtS(s, lateral = 0) {
    const i = this.indexAt(s);
    const p = this.pts[i], a = this.ang[i];
    return [p[0] + Math.cos(a + Math.PI / 2) * lateral, p[1] + Math.sin(a + Math.PI / 2) * lateral, a];
  }

  // Fraction of the lap completed for a car at sample idx (0..1).
  frac(idx) { return idx / this.count; }
}
