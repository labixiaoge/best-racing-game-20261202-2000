// Mistridge Rush — Canvas rendering. Night mountain: gradient sky, stars, a moon,
// two ridge silhouettes, the serpentine road with red/white curbs, the narrow
// valley bridge, the checkered start gantry, six distinct car silhouettes with
// headlight cones, and drifting fog. One fixed full-track view, 1280x720.
import { CFG } from './config.js';

function ridgePath(ctx, base, amp, seed, W, H) {
  ctx.beginPath();
  ctx.moveTo(0, H);
  let y = base;
  for (let x = 0; x <= W; x += 40) {
    y = base + Math.sin((x + seed) * 0.011) * amp + Math.sin((x + seed) * 0.031) * amp * 0.4;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
}

export class Renderer {
  constructor(track) {
    this.track = track;
    // Precomputed scenery: stars and two ridges.
    this.stars = [];
    let s = 12345;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 130; i++) {
      this.stars.push({ x: rnd() * CFG.W, y: rnd() * 240, r: 0.5 + rnd() * 1.3, a: 0.3 + rnd() * 0.7 });
    }
    // Fog blobs drift slowly across the ridge.
    this.fog = [];
    for (let i = 0; i < 7; i++) {
      this.fog.push({ x: rnd() * CFG.W, y: 120 + rnd() * 480, r: 120 + rnd() * 160, v: 4 + rnd() * 7 });
    }
    this.roadPath = null;
    this.buildRoadPath();
  }

  buildRoadPath() {
    const p = new Path2D();
    const pts = this.track.pts;
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
    p.closePath();
    this.roadPath = p;
  }

  draw(ctx, game, time) {
    const W = CFG.W, H = CFG.H;
    // Sky.
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, CFG.skyTop);
    sky.addColorStop(0.55, CFG.skyMid);
    sky.addColorStop(1, CFG.ground);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Stars + moon.
    for (const st of this.stars) {
      ctx.fillStyle = `rgba(220,230,255,${st.a})`;
      ctx.fillRect(st.x, st.y, st.r, st.r);
    }
    ctx.save();
    const mg = ctx.createRadialGradient(1120, 90, 8, 1120, 90, 70);
    mg.addColorStop(0, 'rgba(240,240,220,0.9)');
    mg.addColorStop(0.25, 'rgba(220,220,200,0.55)');
    mg.addColorStop(1, 'rgba(220,220,200,0)');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(1120, 90, 70, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath(); ctx.arc(1120, 90, 26, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Mountain ridges.
    ctx.fillStyle = CFG.mountainFar;
    ridgePath(ctx, 210, 46, 7, W, H); ctx.fill();
    ctx.fillStyle = CFG.mountainNear;
    ridgePath(ctx, 330, 60, 99, W, H); ctx.fill();
    // Ground.
    ctx.fillStyle = CFG.grass;
    ctx.fillRect(0, 300, W, H - 300);
    ctx.fillStyle = CFG.ground;
    ctx.fillRect(0, 0, W, 300);

    this.drawBridge(ctx);
    this.drawRoad(ctx);
    this.drawGantry(ctx);
    game.particles.draw(ctx);
    for (const car of game.cars) this.drawCar(ctx, car, game);
    this.drawFog(ctx, time);
  }

  drawBridge(ctx) {
    // The valley under the top leg, then the bridge deck on top of it.
    const t = this.track;
    const i0 = Math.floor(t.bridge.from * t.count), i1 = Math.floor(t.bridge.to * t.count);
    ctx.save();
    ctx.fillStyle = CFG.valley;
    ctx.beginPath();
    ctx.moveTo(t.pts[i0][0], t.pts[i0][1] - 78);
    for (let i = i0; i <= i1; i++) { const p = t.pts[i]; ctx.lineTo(p[0], p[1] - 78); }
    for (let i = i1; i >= i0; i--) { const p = t.pts[i]; ctx.lineTo(p[0], p[1] + 78); }
    ctx.closePath(); ctx.fill();
    // Deck.
    ctx.strokeStyle = CFG.bridgeDeck;
    ctx.lineWidth = CFG.bridgeHalf * 2 + 8;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(t.pts[i0][0], t.pts[i0][1]);
    for (let i = i0; i <= i1; i++) ctx.lineTo(t.pts[i][0], t.pts[i][1]);
    ctx.stroke();
    // Wooden rails along both deck edges.
    ctx.strokeStyle = '#7a5c38';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let i = i0; i <= i1; i++) {
        const p = t.pts[i], a = t.ang[i];
        const x = p[0] + Math.cos(a + Math.PI / 2) * side * (CFG.bridgeHalf + 5);
        const y = p[1] + Math.sin(a + Math.PI / 2) * side * (CFG.bridgeHalf + 5);
        if (i === i0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawRoad(ctx) {
    const t = this.track;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // Gravel shoulder, then asphalt.
    ctx.strokeStyle = CFG.gravel;
    ctx.lineWidth = CFG.roadHalf * 2 + 18;
    ctx.stroke(this.roadPath);
    ctx.strokeStyle = CFG.asphalt;
    ctx.lineWidth = CFG.roadHalf * 2;
    ctx.stroke(this.roadPath);
    // Bridge asphalt is narrower — repaint that stretch on top.
    const i0 = Math.floor(t.bridge.from * t.count), i1 = Math.floor(t.bridge.to * t.count);
    ctx.strokeStyle = CFG.asphalt;
    ctx.lineWidth = CFG.bridgeHalf * 2;
    ctx.beginPath();
    ctx.moveTo(t.pts[i0][0], t.pts[i0][1]);
    for (let i = i0; i <= i1; i++) ctx.lineTo(t.pts[i][0], t.pts[i][1]);
    ctx.stroke();
    // Edge lines.
    ctx.strokeStyle = CFG.line;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.85;
    ctx.stroke(this.roadPath);
    // Centre dashes.
    ctx.setLineDash([18, 26]);
    ctx.strokeStyle = 'rgba(232,228,210,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke(this.roadPath);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    // Red/white curbs on the hairpins.
    for (const f of CFG.curbAt) {
      const c0 = Math.floor((f - 0.02) * t.count), c1 = Math.floor((f + 0.02) * t.count);
      for (let i = c0; i < c1; i += 2) {
        const p = t.pts[((i % t.count) + t.count) % t.count];
        const a = t.ang[((i % t.count) + t.count) % t.count];
        const nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2);
        const k = Math.floor(i / 2) % 2 === 0;
        ctx.fillStyle = k ? CFG.curbRed : CFG.curbWhite;
        ctx.save();
        ctx.translate(p[0] + nx * (CFG.roadHalf + 4), p[1] + ny * (CFG.roadHalf + 4));
        ctx.rotate(a);
        ctx.fillRect(-4, -6, 9, 12);
        ctx.restore();
      }
    }
    // Brake hint boards before the hairpins.
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const f of [0.28, 0.42, 0.56]) {
      const i = Math.floor(f * t.count);
      const p = t.pts[i], a = t.ang[i];
      const nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2);
      ctx.save();
      ctx.translate(p[0] + nx * (CFG.roadHalf + 16), p[1] + ny * (CFG.roadHalf + 16));
      // Keep the word upright whichever way the road runs here.
      ctx.rotate(a + (Math.cos(a) < 0 ? Math.PI : 0));
      ctx.fillStyle = '#ffb03a';
      ctx.fillRect(-22, -9, 44, 18);
      ctx.fillStyle = '#1a1206';
      ctx.fillText('BRAKE', 0, 4);
      ctx.restore();
    }
    ctx.restore();
  }

  drawGantry(ctx) {
    // Checkered start/finish line + gantry banner across the start straight.
    const t = this.track;
    const p = t.pts[0], a = t.ang[0];
    const nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(a);
    // Checkers across the road.
    const sq = 8;
    for (let i = -4; i < 4; i++) {
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 === 0 ? '#111' : '#f2ede0';
        ctx.fillRect(i * sq, -CFG.roadHalf + j * sq, sq, sq);
      }
    }
    // Gantry posts + banner.
    ctx.fillStyle = '#20242e';
    ctx.fillRect(-4, -CFG.roadHalf - 26, 8, 26);
    ctx.fillRect(-4, CFG.roadHalf, 8, 26);
    ctx.fillStyle = CFG.gantry;
    ctx.fillRect(-6, -CFG.roadHalf - 34, 12, 12);
    ctx.restore();
    // Gantry name, always horizontal so it reads at a glance; set back from the
    // grid so the cars never cover it.
    ctx.save();
    ctx.fillStyle = '#f2ede0';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MISTRIDGE RUSH', p[0] + 210, p[1] - CFG.roadHalf - 40);
    ctx.restore();
  }

  drawCar(ctx, car, game) {
    const def = car.def;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Headlight cone.
    const cone = ctx.createLinearGradient(14, 0, 150, 0);
    cone.addColorStop(0, 'rgba(255,240,180,0.30)');
    cone.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(14, -6); ctx.lineTo(150, -34); ctx.lineTo(150, 34); ctx.lineTo(14, 6);
    ctx.closePath(); ctx.fill();
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(1, 3, 19, 10, 0, 0, Math.PI * 2); ctx.fill();
    // Body by silhouette.
    ctx.fillStyle = def.color;
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (def.shape === 'wedge') {
      ctx.moveTo(20, -7); ctx.lineTo(12, -10); ctx.lineTo(-14, -9); ctx.lineTo(-18, -5);
      ctx.lineTo(-18, 5); ctx.lineTo(-14, 9); ctx.lineTo(12, 10); ctx.lineTo(20, 7);
    } else if (def.shape === 'gt') {
      ctx.moveTo(18, -8); ctx.lineTo(8, -11); ctx.lineTo(-16, -11); ctx.lineTo(-19, -6);
      ctx.lineTo(-19, 6); ctx.lineTo(-16, 11); ctx.lineTo(8, 11); ctx.lineTo(18, 8);
    } else { // retro: round nose, long tail
      ctx.moveTo(16, 0);
      ctx.bezierCurveTo(18, -9, 6, -11, -6, -10);
      ctx.bezierCurveTo(-18, -9, -19, -4, -19, 0);
      ctx.bezierCurveTo(-19, 4, -18, 9, -6, 10);
      ctx.bezierCurveTo(6, 11, 18, 9, 16, 0);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Windshield + roof + rear wing.
    ctx.fillStyle = 'rgba(20,28,48,0.9)';
    ctx.beginPath(); ctx.ellipse(3, 0, 7, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.fillRect(-14, -11, 4, 22);
    // Headlights.
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath(); ctx.arc(17, -5, 2.2, 0, Math.PI * 2); ctx.arc(17, 5, 2.2, 0, Math.PI * 2); ctx.fill();
    // Brake lights flare when braking.
    if (car.braking) {
      ctx.fillStyle = 'rgba(255,40,20,0.95)';
      ctx.beginPath(); ctx.arc(-18, -6, 3.4, 0, Math.PI * 2); ctx.arc(-18, 6, 3.4, 0, Math.PI * 2); ctx.fill();
    }
    // Number on the roof.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(game.cars.indexOf(car) + 1), 3, 3);
    ctx.restore();
    // Drift smoke at the rear wheels.
    if (car.drifting && Math.abs(car.speed) > 100) {
      game.particles.dust(car.x - Math.cos(car.angle) * 14, car.y - Math.sin(car.angle) * 14, 1);
    }
  }

  drawFog(ctx, time) {
    ctx.save();
    for (const f of this.fog) {
      const x = ((f.x + time * f.v) % (CFG.W + 320)) - 160;
      const g = ctx.createRadialGradient(x, f.y, 10, x, f.y, f.r);
      g.addColorStop(0, CFG.fog);
      g.addColorStop(1, 'rgba(180,200,230,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}
