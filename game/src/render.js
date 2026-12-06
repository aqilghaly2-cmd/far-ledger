// render.js — everything the camera sees: the parallax starfield, planets
// with weather and rings, the depot's turning wheel, drifting helium pods,
// asteroid rock, hidden anomalies in their several shapes, and the little
// dart of the survey ship itself. All of it is drawn from the sector's seeds,
// so a world looks the same on every visit.

import { PALETTES } from './config.js';
import { makeRng } from './random.js';

export function drawBackground(ctx, camera, starfield) {
  const grad = ctx.createLinearGradient(0, 0, 0, camera.h);
  grad.addColorStop(0, PALETTES.spaceTop);
  grad.addColorStop(1, PALETTES.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, camera.w, camera.h);
  // Three depths of the same painted sky, sliding at three rates.
  drawLayer(ctx, camera, starfield, 0.18, 1.6, 0.62);
  drawLayer(ctx, camera, starfield, 0.42, 1.0, 0.86);
  drawLayer(ctx, camera, starfield, 0.7, 0.62, 1);
}

function drawLayer(ctx, camera, image, parallax, scale, alpha) {
  const tile = 1024 * scale;
  const ox = (-camera.x * parallax) % tile;
  const oy = (-camera.y * parallax) % tile;
  ctx.globalAlpha = alpha;
  for (let x = ox - tile; x < camera.w + tile; x += tile) {
    for (let y = oy - tile; y < camera.h + tile; y += tile) {
      ctx.drawImage(image, x, y, tile, tile);
    }
  }
  ctx.globalAlpha = 1;
}

function onScreen(x, y, r, camera) {
  return x + r > camera.x && y + r > camera.y && x - r < camera.x + camera.w && y - r < camera.y + camera.h;
}

export function drawPlanet(ctx, planet, camera, now) {
  if (!onScreen(planet.x, planet.y, planet.radius * 1.7, camera)) return;
  const x = planet.x - camera.x;
  const y = planet.y - camera.y;
  const r = planet.radius;
  const [light, mid, dark] = planet.worldKind.colors;
  const rng = makeRng(planet.seed);

  // Atmosphere halo.
  const halo = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 1.45);
  halo.addColorStop(0, mid + '55');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Rings sit behind the disc's top half and in front of its bottom half;
  // drawing the full ellipse first, then the disc, then the front arc gives
  // that pass without any clipping tricks.
  if (planet.ringed) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'rgba(240,220,180,0.5)';
    ctx.lineWidth = r * 0.13;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.55, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = r * 0.05;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.78, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // The disc, lit from the upper left.
  const body = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.15, x, y, r * 1.05);
  body.addColorStop(0, light);
  body.addColorStop(0.55, mid);
  body.addColorStop(1, dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface character, clipped to the disc: bands for gas and storm worlds,
  // craters for rock, mottling for green ones.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = dark;
  const kind = planet.worldKind.id;
  if (kind === 'storm' || kind === 'ocean' || kind === 'crystal' || kind === 'tidal') {
    for (let i = 0; i < 6; i++) {
      const by = y - r + (i / 6) * r * 2 + rng.range(-6, 6);
      ctx.beginPath();
      ctx.ellipse(x + rng.range(-r * 0.3, r * 0.3), by, r * rng.range(0.7, 1.1), r * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(0, r * 0.72);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rng.range(r * 0.05, r * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Night-side terminator.
  const shade = ctx.createLinearGradient(x - r * 0.2, y, x + r * 1.1, y);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(2,4,16,0.55)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  // A bright rim where the light catches the limb — the curve that makes
  // a flat disc read as a world.
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r - 1, -2.35, -0.55);
  ctx.stroke();

  if (planet.ringed) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'rgba(240,220,180,0.65)';
    ctx.lineWidth = r * 0.13;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.55, r * 0.42, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  drawSiteLabel(ctx, x, y + r + 22, planet.name, planet.worldKind.label, planet.surveyed);
}

export const renderFlags = { hideLabels: false };

export function drawSiteLabel(ctx, x, y, name, sub, surveyed) {
  if (renderFlags.hideLabels) return;
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,10,0.9)';
  ctx.shadowBlur = 5;
  ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = surveyed ? '#ffd166' : '#eaf2ff';
  ctx.fillText((surveyed ? '◆ ' : '') + name, x, y);
  ctx.font = '11.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(175,195,228,0.92)';
  ctx.fillText(surveyed ? (sub && sub !== name ? `${sub} — catalogued` : 'catalogued') : sub, x, y + 16);
  ctx.restore();
  ctx.textAlign = 'left';
}

export function drawDepot(ctx, depot, camera, now) {
  const x = depot.x - camera.x;
  const y = depot.y - camera.y;
  if (!onScreen(depot.x, depot.y, 220, camera)) return;
  const pulse = 0.75 + Math.sin(now * 2.4) * 0.25;
  // A pool of home-light around the station, visible from far off: a wide
  // cyan skirt with a warm gold heart, so home reads from across the dark.
  const halo = ctx.createRadialGradient(x, y, 16, x, y, 195);
  halo.addColorStop(0, 'rgba(255, 209, 102, 0.13)');
  halo.addColorStop(0.4, 'rgba(110, 231, 255, 0.15)');
  halo.addColorStop(1, 'rgba(110, 231, 255, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - 195, y - 195, 390, 390);
  // A slow dashed orbit ring, the station's marked approach lane.
  ctx.save();
  ctx.strokeStyle = 'rgba(143, 168, 204, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 12]);
  ctx.lineDashOffset = -now * 5;
  ctx.beginPath();
  ctx.arc(x, y, 88, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Mooring ring, turning slowly, with dock lights.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(now * 0.12);
  ctx.strokeStyle = '#8fa8cc';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.shadowBlur = 9;
  ctx.shadowColor = '#ffd166';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 62, Math.sin(a) * 62, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.restore();
  // Hub and spokes.
  ctx.fillStyle = '#31456b';
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6ee7ff';
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(143,168,204,0.7)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    const a = now * 0.12 + (i / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 58, y + Math.sin(a) * 58);
    ctx.stroke();
  }
  drawSiteLabel(ctx, x, y + 92, depot.name, 'fuel · repairs · upgrades — press E close by to dock', false);
}

export function drawPod(ctx, pod, camera, now) {
  if (pod.taken || !onScreen(pod.x, pod.y, 40, camera)) return;
  const x = pod.x - camera.x;
  const y = pod.y - camera.y + Math.sin(now * 1.7 + pod.bob) * 4;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 30);
  glow.addColorStop(0, 'rgba(255,179,71,0.5)');
  glow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 30, y - 30, 60, 60);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(now * 0.7 + pod.bob) * 0.4);
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(-5, -10, 10, 20);
  ctx.fillStyle = '#ffe1ae';
  ctx.fillRect(-5, -10, 10, 5);
  ctx.fillStyle = '#7a4a12';
  ctx.fillRect(-5, 1, 10, 3);
  ctx.restore();
}

export function drawAnomaly(ctx, anomaly, camera, now, lit) {
  const x = anomaly.x - camera.x;
  const y = anomaly.y - camera.y;
  if (!onScreen(anomaly.x, anomaly.y, 130, camera)) return;
  if (!lit) {
    // Unfound: the barest shimmer, only this close to the ship's view centre.
    ctx.globalAlpha = 0.14 + Math.sin(now * 2 + anomaly.seed) * 0.05;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }
  const rng = makeRng(anomaly.seed);
  const bob = Math.sin(now * 1.3 + anomaly.seed) * 3;
  // A pool of gold light around anything the scanner has woken: the find
  // should glow from across the frame — a hot heart, a wide skirt of light,
  // a slow dashed ring turning around it, and four sparkles at the points
  // of the compass so the eye lands on it instantly.
  const halo = ctx.createRadialGradient(x, y, 4, x, y, 100);
  halo.addColorStop(0, 'rgba(255, 209, 102, 0.44)');
  halo.addColorStop(0.45, 'rgba(255, 179, 71, 0.17)');
  halo.addColorStop(1, 'rgba(255, 179, 71, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - 100, y - 100, 200, 200);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([10, 14]);
  ctx.lineDashOffset = -now * 9;
  ctx.beginPath();
  ctx.arc(x, y + bob, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffe9a8';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const tw = 0.55 + 0.45 * Math.sin(now * 2.3 + i * 1.7 + anomaly.seed);
    const sx = x + Math.cos(a) * 56;
    const sy = y + bob + Math.sin(a) * 56;
    const s = 3.4 * tw + 1.2;
    ctx.globalAlpha = 0.35 + 0.55 * tw;
    ctx.beginPath();
    ctx.moveTo(sx, sy - s);
    ctx.lineTo(sx + s * 0.32, sy - s * 0.32);
    ctx.lineTo(sx + s, sy);
    ctx.lineTo(sx + s * 0.32, sy + s * 0.32);
    ctx.lineTo(sx, sy + s);
    ctx.lineTo(sx - s * 0.32, sy + s * 0.32);
    ctx.lineTo(sx - s, sy);
    ctx.lineTo(sx - s * 0.32, sy - s * 0.32);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(1.3, 1.3);
  ctx.shadowBlur = 16;
  ctx.shadowColor = '#ffd166';
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#ffd166';
  const glyph = anomaly.anomalyKind.glyph;
  if (glyph === 'bloom') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + now * 0.2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 13, Math.sin(a) * 13, 11, 5.5, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (glyph === 'stones') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.fillRect(Math.cos(a) * 20 - 3.5, Math.sin(a) * 20 - 9, 7, 18);
    }
  } else if (glyph === 'well') {
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 8 + i * 8, now * (0.8 - i * 0.2), now * (0.8 - i * 0.2) + Math.PI * 1.4);
      ctx.stroke();
    }
  } else if (glyph === 'moths') {
    for (let i = 0; i < 9; i++) {
      const a = rng.range(0, Math.PI * 2) + now * rng.range(0.4, 0.9);
      const d = rng.range(10, 30);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (glyph === 'ark') {
    // A drowned colony hull: a long ribbed oval, lit along its spine.
    ctx.save();
    ctx.rotate(-0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 1.6;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 8, 0, 3.4, 8.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath();
    ctx.arc(14, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (glyph === 'monolith') {
    // A black slab standing in the dark, one seam of light down its face.
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-8, -24);
    ctx.lineTo(8, -24);
    ctx.lineTo(11, 22);
    ctx.lineTo(-11, 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff8e1';
    ctx.fillRect(-1.1, -19, 2.2, 36);
    ctx.beginPath();
    ctx.arc(0, -13, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (glyph === 'comet') {
    const grad = ctx.createLinearGradient(0, 0, -46, 10);
    grad.addColorStop(0, 'rgba(255,209,102,0.85)');
    grad.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(-52, 8);
    ctx.lineTo(0, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // beacon, garden, ruin: a diamond marker with a heart of light.
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(13, 0);
    ctx.lineTo(0, 18);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.shadowBlur = 0;
  if (lit && !anomaly.surveyed) {
    const label = anomaly.revealedUntil > now ? 'unidentified signal' : anomaly.name;
    drawSiteLabel(ctx, x, y + 62, label, 'hold E to survey', false);
  } else if (anomaly.surveyed) {
    drawSiteLabel(ctx, x, y + 62, anomaly.name, anomaly.anomalyKind.label, true);
  }
}

export function drawAsteroid(ctx, rock, camera, now) {
  if (!onScreen(rock.x, rock.y, rock.radius * 1.4, camera)) return;
  const x = rock.x - camera.x;
  const y = rock.y - camera.y;
  const rng = makeRng(rock.seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rock.angle + now * rock.spin * 0.15);
  ctx.fillStyle = '#6d5a49';
  ctx.strokeStyle = '#463829';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const points = 8;
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const r = rock.radius * rng.range(0.72, 1.08);
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  // Shading, clipped to the silhouette: a soft highlight toward the light
  // and shadowed craters, so the rock reads as a turning lump of stone,
  // not a flat cutout.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,236,200,0.13)';
  ctx.beginPath();
  ctx.arc(-rock.radius * 0.3, -rock.radius * 0.34, rock.radius * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.arc(rock.radius * 0.25, rock.radius * 0.15, rock.radius * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.arc(-rock.radius * 0.42, rock.radius * 0.4, rock.radius * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.stroke();
  ctx.restore();
}

export function drawShip(ctx, ship, camera, now) {
  const x = ship.x - camera.x;
  const y = ship.y - camera.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  // Engine flame, sized by the smoothed throttle.
  if (ship.throttle > 0.04) {
    const len = 20 + ship.throttle * 26 + Math.sin(now * 41) * 4;
    const flame = ctx.createLinearGradient(-12, 0, -12 - len, 0);
    flame.addColorStop(0, 'rgba(255,240,190,0.95)');
    flame.addColorStop(0.35, 'rgba(255,166,66,0.8)');
    flame.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-11, -5.5);
    ctx.lineTo(-12 - len, 0);
    ctx.lineTo(-11, 5.5);
    ctx.closePath();
    ctx.fill();
  }
  // The dart: a silhouette a player learns to love at a glance.
  ctx.shadowBlur = 14;
  ctx.shadowColor = 'rgba(110,231,255,0.6)';
  const hull = ctx.createLinearGradient(0, -12, 0, 12);
  hull.addColorStop(0, '#f4f8ff');
  hull.addColorStop(0.5, '#b9c9e4');
  hull.addColorStop(1, '#5f7598');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(2, -7);
  ctx.lineTo(-8, -15);
  ctx.lineTo(-13, -13);
  ctx.lineTo(-9, 0);
  ctx.lineTo(-13, 13);
  ctx.lineTo(-8, 15);
  ctx.lineTo(2, 7);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#2c3c58';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Canopy.
  ctx.fillStyle = '#123a5e';
  ctx.beginPath();
  ctx.ellipse(7, 0, 6.5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,230,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(8.5, -1, 3.4, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wing stripes in survey-gold.
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-8, -13.5, 5, 3);
  ctx.fillRect(-8, 10.5, 5, 3);
  ctx.restore();
}

export function drawSurveyRing(ctx, ship, site, progress, camera) {
  const x = site.x - camera.x;
  const y = site.y - camera.y;
  const r = site.radius + 30;
  ctx.strokeStyle = 'rgba(110,231,255,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#6ee7ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();
  // A beam ties ship to site while the survey runs.
  ctx.strokeStyle = 'rgba(110,231,255,0.35)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 7]);
  ctx.beginPath();
  ctx.moveTo(ship.x - camera.x, ship.y - camera.y);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.setLineDash([]);
}
