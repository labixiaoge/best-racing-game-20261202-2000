// Mistridge Rush — game loop and state machine: menu → countdown → race → finish.
// ?shot=start|play|finish stages a deterministic frame for screenshots by actually
// driving the race with the AI (player included) and freezing the result.
import { CFG, CAR_DEFS, rng } from './config.js';
import { Track } from './track.js';
import { Car } from './car.js';
import { AIController, AutoDriver } from './ai.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { HUD } from './hud.js';
import { AudioSys } from './audio.js';
import { Particles } from './particles.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');           // start | play | finish | null
const SEED = Number(params.get('seed') || 7);

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.track = new Track();
    this.renderer = new Renderer(this.track);
    this.hud = new HUD(this.track);
    this.input = new Input(canvas);
    this.audio = new AudioSys();
    this.particles = new Particles();
    this.state = 'menu';
    this.raceTime = 0;
    this.countT = 0;
    this.countStep = 3;
    this.position = 6;
    this.time = 0;
    this.blink = true;
    this.paused = false;
    this.buildCars(SEED);
    if (SHOT) this.stageShot(SHOT);
  }

  buildCars(seed) {
    const r = rng(seed);
    this.cars = [];
    this.controllers = [];
    // Player takes grid slot 3 (second row); rivals fill the rest.
    const slots = [3, 0, 1, 2, 4, 5];
    CAR_DEFS.forEach((def, i) => {
      const car = new Car(def, this.track, slots[i]);
      car.gridSlot = slots[i];
      this.cars.push(car);
      this.controllers.push(i === 0 ? null : new AIController(car, this.track, rng(seed * 31 + i * 7)));
    });
    for (const car of this.cars) car.updateProgress();
    this.autoDriver = new AutoDriver(this.cars[0], this.track, rng(seed * 13 + 5));
    this.updatePositions();
  }

  reset(seed = SEED) {
    this.buildCars(seed);
    this.particles = new Particles();
    this.raceTime = 0;
    this.state = 'countdown';
    this.countT = 0;
    this.countStep = 3;
    this.lastBeep = 3;
    this.audio.ensure();
  }

  // Fresh race state, same seed: the deterministic re-drive for ?shot=play.
  rebuildRace() {
    this.buildCars(SEED);
    this.particles = new Particles();
    this.raceTime = 0;
    this.state = 'race';
    this.countStep = 0;
  }

  // ---- screenshot staging: drive the race for real, then freeze the state ----
  stageShot(shot) {
    this.state = 'countdown';
    this.countT = 2.0; this.countStep = 2; // lights showing 2
    this.raceTime = 0;
    if (shot === 'start') return; // grid + red lights is the shot
    // Fast-forward with the AI driving every car, player included.
    this.state = 'race';
    const dt = 1 / 60;
    if (shot === 'play') {
      // Two passes, both deterministic: pass 1 finds the best freeze frame in
      // lap 2's second hairpin (drifting beats merely fast); pass 2 re-drives
      // to exactly that step so the capture shows it.
      let bestStep = -1, bestScore = -1, step = 0;
      while (step++ < 60 * 120) {
        this.stepRace(dt, true);
        const p = this.cars[0];
        const f = this.track.frac(p.idx);
        if (p.lap === 2 && f > 0.39 && f < 0.50) {
          // Drifting on the road beats merely fast; off the road never wins.
          const score = p.speed + (p.drifting ? 1000 : 0) - (p.offTrack ? 5000 : 0);
          if (score > bestScore) { bestScore = score; bestStep = step; }
        }
        if ((p.lap === 2 && f > 0.50 && bestStep > 0) || p.lap > 2) break;
      }
      if (bestStep > 0) {
        this.rebuildRace();
        for (let i = 0; i < bestStep; i++) this.stepRace(dt, true);
      }
      return;
    }
    let steps = 0;
    const maxSteps = 60 * 300;
    while (steps++ < maxSteps) {
      this.stepRace(dt, true);
      // Wait until every car has crossed the line, so the results table shows
      // six real finish times instead of estimates.
      if (shot === 'finish' && this.cars.every((c) => c.finished)) break;
    }
    if (shot === 'finish') {
      this.state = 'finish';
      // Anyone still out after the cap gets the time they were on.
      for (const c of this.cars) if (!c.finished) { c.finished = true; c.finishTime = this.raceTime; }
      this.updatePositions();
    }
  }

  stepRace(dt, auto) {
    this.raceTime += dt;
    const player = this.cars[0];
    this.updatePositions();
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      const prevS = car.s;
      let inp;
      if (auto || i !== 0) {
        inp = i === 0 ? this.autoDriver.input(dt) : this.controllers[i].input(dt, player.progress);
      } else {
        inp = this.input.drive();
      }
      if (car.finished) { inp = { up: false, down: true, left: false, right: false, drift: false }; }
      car.update(dt, inp, this.raceTime);
      const ev = car.checkLine(prevS);
      if (ev === 'finish' && car === player) this.onPlayerFinish();
      car.updateProgress();
      // Tyre marks + dust + sparks.
      if (car.drifting && Math.abs(car.speed) > 120) {
        this.particles.tyre(car.x, car.y, car.angle);
        if (Math.random() < 0.5) this.particles.dust(car.x, car.y, 1);
      }
      if (car.offTrack && Math.abs(car.speed) > 60 && Math.random() < 0.4) {
        this.particles.dust(car.x, car.y, 1, '170,160,140');
      }
      if (car.scraping) this.particles.sparks(car.x, car.y, 3);
    }
    this.particles.update(dt);
    this.updatePositions();
    this.audio.engineUpdate(Math.abs(player.speed) / CFG.maxSpeed, player.drifting, this.state === 'race');
  }

  onPlayerFinish() {
    this.audio.finish();
    setTimeout(() => { if (this.state === 'race') this.state = 'finish'; }, 900);
  }

  updatePositions() {
    const ranked = [...this.cars].sort((a, b) => b.progress - a.progress);
    this.position = ranked.indexOf(this.cars[0]) + 1;
    this.ranked = ranked;
  }

  // ---- main loop ----
  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(0.05, (now - (this.lastT ?? now)) / 1000 || 0.016);
    this.lastT = now;
    this.time += dt;
    this.blink = Math.floor(this.time * 1.6) % 2 === 0;

    if (this.input.wasPressed('m')) this.audio.toggleMute();
    if (this.input.wasPressed('p') && this.state === 'race') this.paused = !this.paused;

    // Screenshot staging (?shot=...): the frame is frozen exactly where the
    // staging drive left it, so the capture shows the intended moment.
    if (!SHOT) {
    if (this.state === 'menu' && (this.input.wasPressed('enter') || this.input.mouse.clicked)) {
      this.audio.ensure();
      this.reset();
    } else if (this.state === 'countdown') {
      this.countT += dt;
      const step = this.countT < 1 ? 3 : this.countT < 2 ? 2 : this.countT < 3 ? 1 : 0;
      if (step !== this.countStep) {
        this.countStep = step;
        if (step === 0) { this.audio.go(); this.state = 'race'; }
        else this.audio.count();
      }
    } else if (this.state === 'race' && !this.paused) {
      if (this.input.wasPressed('r')) this.reset();
      this.stepRace(dt, false);
    } else if (this.state === 'finish' && this.input.wasPressed('enter')) {
      this.reset();
    }
    } // end !SHOT guard
    this.input.clearPressed();

    // Draw.
    const ctx = this.ctx;
    ctx.clearRect(0, 0, CFG.W, CFG.H);
    this.renderer.draw(ctx, this, this.time);
    this.hud.draw(ctx, this);
    if (this.paused && this.state === 'race') {
      ctx.fillStyle = 'rgba(5,8,18,0.6)';
      ctx.fillRect(0, 0, CFG.W, CFG.H);
      ctx.fillStyle = CFG.hudText;
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED — press P to resume', CFG.W / 2, CFG.H / 2);
    }
  }

  start() {
    requestAnimationFrame((t) => this.frame(t));
  }
}

const canvas = document.getElementById('game');
const game = new Game(canvas);
game.start();
