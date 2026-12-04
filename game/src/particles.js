// particles.js — one small particle pool for everything that sparkles:
// engine exhaust, collision sparks, helium-pod glints and the golden burst
// that marks a discovery. Particles are plain objects recycled in place.

const MAX = 900;

export class Particles {
  constructor() {
    this.pool = [];
    for (let i = 0; i < MAX; i++) {
      this.pool.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#fff', drag: 1, glow: false });
    }
    this.cursor = 0;
  }

  spawn(x, y, vx, vy, life, size, color, drag = 0.98, glow = false) {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX;
    p.alive = true;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.maxLife = life; p.size = size; p.color = color; p.drag = drag; p.glow = glow;
  }

  exhaust(x, y, angle, rng, boosting) {
    const spread = 0.35;
    const back = angle + Math.PI + rng.range(-spread, spread);
    const speed = rng.range(120, 210) * (boosting ? 1.5 : 1);
    const color = boosting ? '#ffd166' : rng.pick(['#7fe3ff', '#4db8ff', '#bfefff']);
    this.spawn(x, y, Math.cos(back) * speed, Math.sin(back) * speed, rng.range(0.25, 0.5), rng.range(1.6, 3.2), color, 0.94, true);
  }

  burst(x, y, rng, color = '#ffd166', count = 42) {
    for (let i = 0; i < count; i++) {
      const a = rng.range(0, Math.PI * 2);
      const speed = rng.range(30, 260);
      this.spawn(x, y, Math.cos(a) * speed, Math.sin(a) * speed, rng.range(0.5, 1.3), rng.range(1.5, 3.6), rng.pick([color, '#fff3c4', '#ffffff']), 0.96, true);
    }
  }

  sparks(x, y, rng, count = 16) {
    for (let i = 0; i < count; i++) {
      const a = rng.range(0, Math.PI * 2);
      const speed = rng.range(60, 300);
      this.spawn(x, y, Math.cos(a) * speed, Math.sin(a) * speed, rng.range(0.2, 0.55), rng.range(1.2, 2.4), rng.pick(['#ffb347', '#ff6b7a', '#ffe9c4']), 0.95, true);
    }
  }

  update(dt) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= p.drag;
      p.vy *= p.drag;
    }
  }

  draw(ctx, camera) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      const sx = p.x - camera.x;
      const sy = p.y - camera.y;
      if (sx < -20 || sy < -20 || sx > camera.w + 20 || sy > camera.h + 20) continue;
      const t = p.life / p.maxLife;
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.fillStyle = p.color;
      if (p.glow) {
        ctx.shadowBlur = 8;
        ctx.shadowColor = p.color;
      }
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * (0.5 + t * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }
}
