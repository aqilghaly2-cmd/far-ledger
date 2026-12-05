// scanner.js — the survey ping. A ring rolls out from the ship; every hidden
// anomaly it washes over answers — a blip, a chime, and a gold diamond on the
// map that stays lit for a while. Planets are charted and always visible;
// anomalies exist only once the scanner (or a very close pass) finds them.

import { SCANNER } from './config.js';
import { dist } from './random.js';

export class Scanner {
  constructor(sound) {
    this.sound = sound;
    this.radiusBonus = 1; // the depot's Wide Array upgrade raises this
    this.pings = [];      // live rings: {x, y, r}
    this.cooldownLeft = 0;
    this.answered = 0;    // anomalies lit by the most recent ping
  }

  get maxRadius() {
    return SCANNER.baseRadius * this.radiusBonus;
  }

  get ready() {
    return this.cooldownLeft <= 0;
  }

  fire(ship, now) {
    if (!this.ready) return false;
    this.cooldownLeft = SCANNER.cooldown;
    this.pings.push({ x: ship.x, y: ship.y, r: 12 });
    this.answered = 0;
    this.sound.ping();
    return true;
  }

  update(dt, world, ship, now, onReveal) {
    this.cooldownLeft = Math.max(0, this.cooldownLeft - dt);
    const kept = [];
    for (const ping of this.pings) {
      ping.r += SCANNER.expandSpeed * dt;
      for (const anomaly of world.anomalies) {
        if (anomaly.surveyed) continue;
        const d = dist(ping.x, ping.y, anomaly.x, anomaly.y);
        const wasLit = anomaly.revealedUntil > now;
        if (d <= ping.r && d >= ping.r - SCANNER.expandSpeed * dt - 4 && !wasLit) {
          anomaly.revealedUntil = now + SCANNER.revealHold;
          this.answered++;
          onReveal(anomaly);
        }
      }
      if (ping.r < this.maxRadius) kept.push(ping);
    }
    this.pings = kept;

    // A close pass reveals too — fly within a stone's throw and the site
    // shows itself, scanner or no scanner.
    for (const anomaly of world.anomalies) {
      if (!anomaly.surveyed && anomaly.revealedUntil <= now) {
        if (dist(ship.x, ship.y, anomaly.x, anomaly.y) < 120) {
          anomaly.revealedUntil = now + 2.5;
          onReveal(anomaly);
        }
      }
    }
  }

  isLit(anomaly, now) {
    return anomaly.surveyed || anomaly.revealedUntil > now;
  }

  draw(ctx, camera) {
    for (const ping of this.pings) {
      const t = ping.r / this.maxRadius;
      const x = ping.x - camera.x;
      const y = ping.y - camera.y;
      // The swept disc: the part of the dark the ping has already questioned.
      const fill = ctx.createRadialGradient(x, y, ping.r * 0.55, x, y, ping.r);
      fill.addColorStop(0, 'rgba(110, 231, 255, 0)');
      fill.addColorStop(1, `rgba(110, 231, 255, ${0.07 * (1 - t)})`);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, ping.r, 0, Math.PI * 2);
      ctx.fill();
      // The leading edge, bright and doubled.
      ctx.strokeStyle = `rgba(190, 245, 255, ${0.85 * (1 - t)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, ping.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(110, 231, 255, ${0.22 * (1 - t)})`;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(x, y, ping.r - 6, 0, Math.PI * 2);
      ctx.stroke();
      // An echo ring trailing the front, so one ping reads as a wave.
      if (ping.r > 70) {
        ctx.strokeStyle = `rgba(110, 231, 255, ${0.30 * (1 - t)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(x, y, ping.r * 0.78, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}
