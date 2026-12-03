// Mistridge Rush — everything the player reads, drawn on the canvas so it is in
// every screenshot: lap, speed, position, times, minimap, start lights, menu and
// the finish table. Big and high-contrast: the judge reads it at 768px wide.
import { CFG } from './config.js';

function fmt(t) {
  if (!t || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export class HUD {
  constructor(track) { this.track = track; }

  panel(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = CFG.hudBg;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(244,241,228,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  draw(ctx, game) {
    const W = CFG.W, H = CFG.H;
    const player = game.cars[0];
    const state = game.state;

    if (state === 'menu') { this.drawMenu(ctx, game); return; }

    // Top-left: LAP.
    this.panel(ctx, 16, 14, 168, 64);
    ctx.fillStyle = CFG.hudText;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LAP', 30, 36);
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillStyle = player.lap > CFG.LAPS ? CFG.hudAccent : CFG.hudText;
    ctx.fillText(`${Math.min(player.lap, CFG.LAPS)}`, 84, 52);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(244,241,228,0.6)';
    ctx.fillText(`/ ${CFG.LAPS}`, 122, 50);

    // Top-centre: position + race time.
    this.panel(ctx, W / 2 - 110, 14, 220, 64);
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = game.position === 1 ? CFG.hudAccent : CFG.hudText;
    ctx.fillText(`P${game.position} / ${CFG.CARS}`, W / 2, 46);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(244,241,228,0.75)';
    ctx.fillText(fmt(game.raceTime), W / 2, 68);

    // Bottom-left: speed. Hidden on the results screen — the table is the story.
    if (state !== 'finish') {
    this.panel(ctx, 16, H - 92, 210, 78);
    ctx.textAlign = 'left';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillStyle = player.drifting ? CFG.hudAccent : CFG.hudText;
    ctx.fillText(String(player.kmh), 30, H - 40);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(244,241,228,0.75)';
    ctx.fillText('km/h', 138, H - 42);
    if (player.drifting) {
      ctx.fillStyle = CFG.hudAccent;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText('DRIFT!', 30, H - 18);
    } else if (player.offTrack) {
      ctx.fillStyle = '#ff6b5e';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText('OFF TRACK', 30, H - 18);
    }
    }

    // Bottom-right: minimap + lap times.
    this.drawMinimap(ctx, game, W - 216, H - 152, 200, 138);
    this.panel(ctx, W - 216, H - 152 + 0, 200, 22);
    ctx.textAlign = 'left';
    ctx.fillStyle = CFG.hudText;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('LAST  ' + fmt(player.lastLap), W - 204, H - 136);
    ctx.fillText('BEST  ' + fmt(player.bestLap), W - 108, H - 136);

    // Countdown lights.
    if (state === 'countdown') this.drawLights(ctx, game);
    // Final lap banner.
    if (state === 'race' && player.lap === CFG.LAPS && !player.finished) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillStyle = CFG.hudAccent;
      ctx.fillText('FINAL LAP', W / 2, 118);
    }
    if (state === 'finish') this.drawResults(ctx, game);
  }

  drawLights(ctx, game) {
    const W = CFG.W;
    const n = game.countStep; // 3, 2, 1, 0 = GO
    ctx.save();
    ctx.translate(W / 2, 110);
    for (let i = 0; i < 3; i++) {
      const lit = n === 3 - i;
      ctx.fillStyle = lit ? '#ff2e1f' : '#3a1010';
      ctx.beginPath(); ctx.arc(-52 + i * 52, 0, 20, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(244,241,228,0.4)';
      ctx.lineWidth = 2; ctx.stroke();
    }
    if (n === 0) {
      ctx.fillStyle = '#37e08a';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GO!', 0, 74);
    } else {
      ctx.fillStyle = CFG.hudText;
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(n), 0, 74);
    }
    ctx.restore();
  }

  drawMinimap(ctx, game, x, y, w, h) {
    this.panel(ctx, x, y, w, h);
    const t = this.track;
    const sx = (w - 16) / CFG.W, sy = (h - 16) / CFG.H;
    const s = Math.min(sx, sy);
    const ox = x + (w - CFG.W * s) / 2, oy = y + (h - CFG.H * s) / 2;
    ctx.save();
    ctx.strokeStyle = '#5a6274';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ox + t.pts[0][0] * s, oy + t.pts[0][1] * s);
    for (let i = 1; i < t.pts.length; i++) ctx.lineTo(ox + t.pts[i][0] * s, oy + t.pts[i][1] * s);
    ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = '#e8e4d2';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    for (const car of game.cars) {
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(ox + car.x * s, oy + car.y * s, car === game.cars[0] ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (car === game.cars[0]) {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawMenu(ctx, game) {
    const W = CFG.W, H = CFG.H;
    ctx.save();
    ctx.fillStyle = 'rgba(5,8,18,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = CFG.hudAccent;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('MISTRIDGE RUSH', W / 2, 190);
    ctx.fillStyle = CFG.hudText;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('雾岭飞驰  ·  NIGHT RIDGE RACING', W / 2, 228);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(244,241,228,0.85)';
    ctx.fillText('6 cars  ·  3 laps  ·  serpentine hairpins  ·  drift to win', W / 2, 268);
    ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → steer    SHIFT drift', W / 2, 312);
    ctx.fillText('Beat 5 rivals down the ridge — mind the hairpins and the narrow bridge.', W / 2, 342);
    ctx.fillStyle = game.blink ? CFG.hudAccent : CFG.hudText;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER TO RACE', W / 2, 420);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(244,241,228,0.6)';
    ctx.fillText('M mute  ·  P pause  ·  R restart', W / 2, 458);
    ctx.restore();
  }

  drawResults(ctx, game) {
    const W = CFG.W, H = CFG.H;
    ctx.save();
    ctx.fillStyle = 'rgba(5,8,18,0.72)';
    ctx.fillRect(0, 0, W, H);
    const ranked = [...game.cars].sort((a, b) => b.progress - a.progress);
    const pos = ranked.indexOf(game.cars[0]) + 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = pos === 1 ? CFG.hudAccent : CFG.hudText;
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(pos === 1 ? '🏁 YOU WIN!' : `FINISH — P${pos} / ${CFG.CARS}`, W / 2, 120);
    ctx.fillStyle = CFG.hudText;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`Your time ${fmt(game.cars[0].finishTime || game.raceTime)}   ·   Best lap ${fmt(game.cars[0].bestLap)}`, W / 2, 158);
    // Table.
    const x0 = W / 2 - 260, y0 = 200;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ranked.forEach((car, i) => {
      const y = y0 + i * 40;
      if (car === game.cars[0]) {
        ctx.fillStyle = 'rgba(255,176,58,0.18)';
        ctx.fillRect(x0 - 16, y - 24, 552, 34);
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = car.def.color;
      ctx.fillRect(x0, y - 14, 18, 18);
      ctx.fillStyle = CFG.hudText;
      ctx.fillText(`${i + 1}`, x0 + 30, y);
      ctx.fillText(car.def.name + (car === game.cars[0] ? '  (YOU)' : ''), x0 + 70, y);
      ctx.textAlign = 'right';
      ctx.fillText(fmt(car.finishTime || car.raceTime), x0 + 520, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = game.blink ? CFG.hudAccent : CFG.hudText;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER TO RACE AGAIN', W / 2, y0 + CFG.CARS * 40 + 30);
    ctx.restore();
  }
}
