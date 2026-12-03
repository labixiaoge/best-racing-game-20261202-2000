// Mistridge Rush — all tuning numbers and palette in one place.
// Night mountain ridge, 6 cars, 3 laps, top-down 2D, Canvas 2D, no libraries.
export const CFG = {
  W: 1280,
  H: 720,
  LAPS: 3,
  CARS: 6,
  // physics (px, seconds)
  accel: 300,        // player acceleration px/s^2
  brake: 620,
  reverseAccel: 200,
  maxSpeed: 540,     // ~297 km/h on the HUD
  maxReverse: 140,
  drag: 0.28,        // per-second proportional drag
  offDrag: 1.6,      // extra drag on gravel / grass
  offMaxSpeed: 210,  // speed cap off the asphalt
  turnRate: 2.55,    // rad/s at full speed
  driftTurn: 1.38,   // steering multiplier while drifting
  driftGrip: 1.1,    // slide decay while drifting (low = slides longer)
  grip: 6.5,         // slide decay normally
  wallBounce: 0.55,  // speed kept after scraping the edge
  kmh: 0.55,         // px/s -> km/h shown on the HUD
  // track
  roadHalf: 32,      // half width of the road in px
  bridgeHalf: 24,    // narrower half width on the valley bridge
  curbAt: [0.30, 0.44, 0.58], // spline fractions where red/white curbs run
  // palette — night mountain
  skyTop: '#0b1026',
  skyMid: '#131a3a',
  ground: '#0e1a24',
  mountainFar: '#16233d',
  mountainNear: '#0d1526',
  grass: '#12291f',
  gravel: '#3a3428',
  asphalt: '#2e323c',
  asphaltEdge: '#4a5060',
  line: '#e8e4d2',
  curbRed: '#c33b2e',
  curbWhite: '#f2ede0',
  bridgeDeck: '#4d3b2a',
  valley: '#070a14',
  fog: 'rgba(180, 200, 230, 0.05)',
  gantry: '#f2ede0',
  hudBg: 'rgba(6, 10, 22, 0.72)',
  hudText: '#f4f1e4',
  hudAccent: '#ffb03a',
};

export const CAR_DEFS = [
  // player first; each car: name, colour, body shape, accel/ top-speed / grip
  { name: 'YOU',      color: '#ff7a1a', dark: '#c25a08', shape: 'wedge',  accel: 1.00, top: 1.00, grip: 1.00, ai: null },
  { name: 'KAZE',     color: '#2f9dff', dark: '#1c6fc4', shape: 'gt',     accel: 0.98, top: 1.01, grip: 0.98, ai: { skill: 0.94, aggression: 0.9,  offset: -10 } },
  { name: 'NOVA',     color: '#37e08a', dark: '#1d9e58', shape: 'retro',  accel: 1.02, top: 0.97, grip: 1.02, ai: { skill: 0.90, aggression: 0.7,  offset: 12 } },
  { name: 'VESPER',   color: '#b678ff', dark: '#7d3fd1', shape: 'wedge',  accel: 0.96, top: 1.03, grip: 0.96, ai: { skill: 0.97, aggression: 1.0,  offset: -4 } },
  { name: 'ORIN',     color: '#ffd23d', dark: '#c79d12', shape: 'gt',     accel: 1.00, top: 0.99, grip: 1.00, ai: { skill: 0.88, aggression: 0.6,  offset: 8 } },
  { name: 'MIRA',     color: '#f2f2f2', dark: '#9aa0aa', shape: 'retro',  accel: 0.99, top: 1.00, grip: 0.99, ai: { skill: 0.92, aggression: 0.8,  offset: 0 } },
];

// mulberry32 — deterministic RNG so ?shot= replays look the same every run.
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
// shortest signed angle difference, in (-PI, PI]
export function angleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
