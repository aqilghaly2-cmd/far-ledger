// world.js — builds one sector of space from a seed: the depot station where
// every run begins, nine planets worth flying to, hidden anomalies, drifting
// helium pods, asteroid belts and the painted starfield behind it all. The
// same seed always builds the same sector.

import { WORLD, SHIP } from './config.js';
import { planetName, beltName, PLANET_KINDS, ANOMALY_KINDS } from './names.js';
import { dist } from './random.js';

const MIN_GAP = 620; // sites keep this much elbow room between each other

function farFromAll(rng, placed, size) {
  for (let tries = 0; tries < 60; tries++) {
    const x = rng.range(320, size - 320);
    const y = rng.range(320, size - 320);
    if (placed.every((p) => dist(x, y, p.x, p.y) > MIN_GAP + (p.radius || 0))) return { x, y };
  }
  return { x: rng.range(320, size - 320), y: rng.range(320, size - 320) };
}

export function generateSector(rng, sectorNumber) {
  const size = WORLD.size;
  const placed = [];
  const cx = size / 2;
  const cy = size / 2;

  // The depot: home, fuel pump and trading post, at the sector's heart.
  const depot = { kind: 'depot', name: 'Ledger Depot', x: cx, y: cy, radius: 54 };
  placed.push(depot);

  // Planets: the charted sites. Their data value grows with depth — the rim
  // pays more because the fuel to reach it costs more.
  const planets = [];
  for (let i = 0; i < WORLD.planetCount; i++) {
    const pos = farFromAll(rng, placed, size);
    const kind = PLANET_KINDS[i % PLANET_KINDS.length];
    const planet = {
      kind: 'planet',
      id: `planet-${i}`,
      name: planetName(rng),
      worldKind: kind,
      x: pos.x,
      y: pos.y,
      radius: rng.range(64, 118),
      ringed: rng.chance(0.35),
      spin: rng.range(0, Math.PI * 2),
      depth: dist(pos.x, pos.y, cx, cy) / (size / 2), // 0 at the depot, ~1.4 at the corners
      surveyed: false,
      seed: rng.int(1, 1e9),
    };
    planets.push(planet);
    placed.push(planet);
  }

  // Anomalies: unlisted, unlit, and worth more than planets — if the scanner
  // finds them first.
  const anomalies = [];
  for (let i = 0; i < WORLD.anomalyCount; i++) {
    const pos = farFromAll(rng, placed, size);
    const kind = ANOMALY_KINDS[i % ANOMALY_KINDS.length];
    const anomaly = {
      kind: 'anomaly',
      id: `anomaly-${i}`,
      name: kind.label,
      anomalyKind: kind,
      x: pos.x,
      y: pos.y,
      radius: rng.range(22, 34),
      depth: dist(pos.x, pos.y, cx, cy) / (size / 2),
      surveyed: false,
      revealedUntil: -1, // set by the scanner; -1 means never lit
      seed: rng.int(1, 1e9),
    };
    anomalies.push(anomaly);
    placed.push(anomaly);
  }

  // Helium pods drift anywhere, small mercies on a long route.
  const pods = [];
  for (let i = 0; i < WORLD.fuelPodCount; i++) {
    pods.push({
      kind: 'pod',
      x: rng.range(150, size - 150),
      y: rng.range(150, size - 150),
      radius: 13,
      taken: false,
      bob: rng.range(0, Math.PI * 2),
    });
  }

  // Asteroid belts: arcs of rock that punish a careless line. Deeper sectors
  // pack more rock into each belt.
  const belts = [];
  const rocksPerBelt = 26 + sectorNumber * 7;
  for (let b = 0; b < WORLD.beltCount; b++) {
    const center = farFromAll(rng, placed, size);
    const rocks = [];
    for (let i = 0; i < rocksPerBelt; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(40, 330);
      rocks.push({
        x: center.x + Math.cos(a) * r,
        y: center.y + Math.sin(a) * r * 0.72,
        radius: rng.range(9, 30),
        spin: rng.range(-0.4, 0.4),
        angle: rng.range(0, Math.PI * 2),
        seed: rng.int(1, 1e9),
      });
    }
    belts.push({ name: beltName(rng), x: center.x, y: center.y, rocks });
    placed.push({ x: center.x, y: center.y, radius: 200 });
  }

  return { size, depot, planets, anomalies, pods, belts, sectorNumber };
}

// The painted backdrop: three depths of stars plus slow nebula wash, drawn
// once per sector onto an offscreen canvas the renderer tiles with parallax.
export function paintStarfield(rng, size) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 1024, 1024);
  const nebulaColors = ['rgba(64,42,140,0.20)', 'rgba(16,80,120,0.18)', 'rgba(120,40,90,0.14)', 'rgba(20,90,80,0.15)'];
  for (let i = 0; i < 9; i++) {
    const x = rng.range(0, 1024);
    const y = rng.range(0, 1024);
    const r = rng.range(140, 380);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const color = rng.pick(nebulaColors);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 420; i++) {
    const bright = rng.chance(0.12);
    ctx.globalAlpha = rng.range(0.25, bright ? 1 : 0.7);
    ctx.fillStyle = bright ? '#ffffff' : rng.pick(['#cfe0ff', '#ffe9c4', '#9fc4ff']);
    const s = bright ? rng.range(1.4, 2.4) : rng.range(0.5, 1.3);
    ctx.fillRect(rng.range(0, 1024), rng.range(0, 1024), s, s);
  }
  ctx.globalAlpha = 1;
  return canvas;
}

export function siteSurveyRange(site) {
  return site.radius + SHIP.surveyRangePad;
}
