// Mistridge Rush — tyre marks, dust and sparks. Marks persist on the road so a
// drifted hairpin stays visible; dust and sparks are short-lived puffs.
export class Particles {
  constructor() {
    this.marks = [];   // {x1,y1,x2,y2,a} fading dark tyre strokes
    this.puffs = [];   // {x,y,vx,vy,r,life,maxLife,color,size}
  }

  tyre(x, y, angle, width = 3) {
    const px = Math.cos(angle), py = Math.sin(angle);
    const nx = -py, ny = px;
    for (const off of [-7, 7]) {
      this.marks.push({
        x1: x + nx * off - px * 6, y1: y + ny * off - py * 6,
        x2: x + nx * off + px * 6, y2: y + ny * off + py * 6,
        a: 0.75,
      });
    }
    if (this.marks.length > 2600) this.marks.splice(0, this.marks.length - 2600);
  }

  dust(x, y, n = 2, color = '200,190,170') {
    for (let i = 0; i < n; i++) {
      this.puffs.push({
        x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 24, vy: (Math.random() - 0.5) * 24,
        r: 3 + Math.random() * 5, life: 0, maxLife: 0.5 + Math.random() * 0.4,
        color, size: 1,
      });
    }
  }

  sparks(x, y, n = 6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 140;
      this.puffs.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        r: 1.5 + Math.random() * 1.5, life: 0, maxLife: 0.25 + Math.random() * 0.2,
        color: '255,190,60', size: 1,
      });
    }
  }

  update(dt) {
    for (let i = this.marks.length - 1; i >= 0; i--) {
      this.marks[i].a -= dt * 0.006;   // marks linger for well over a lap
      if (this.marks[i].a <= 0.05) this.marks.splice(i, 1);
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.life += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.96; p.vy *= 0.96;
      if (p.life >= p.maxLife) this.puffs.splice(i, 1);
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const m of this.marks) {
      ctx.strokeStyle = `rgba(12,10,8,${m.a.toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(m.x1, m.y1); ctx.lineTo(m.x2, m.y2); ctx.stroke();
    }
    for (const p of this.puffs) {
      const t = 1 - p.life / p.maxLife;
      ctx.fillStyle = `rgba(${p.color},${(0.5 * t).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.6 - t * 0.6), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}
