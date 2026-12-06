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
  // finds them first. The deeper sectors hide more of them: the dark gets
  // stranger the further from the depot's light you sail.
  const anomalyTotal = WORLD.anomalyCount + (sectorNumber - 1) * 2;
  const anomalies = [];
  for (let i = 0; i < anomalyTotal; i++) {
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

  // Helium pods drift anywhere, small mercies on a long route — and the
  // longer routes of deeper sectors drift with a few more of them.
  const podTotal = WORLD.fuelPodCount + (sectorNumber - 1) * 4;
  const pods = [];
  for (let i = 0; i < podTotal; i++) {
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
// Every blob and star is painted at its wrapped offsets too, so the tiles
// meet without a seam — no hard rectangle edges in the sky.
export function paintStarfield(rng, size) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 1024, 1024);
  const wrapped = (draw) => {
    for (const dx of [-1024, 0, 1024]) {
      for (const dy of [-1024, 0, 1024]) draw(dx, dy);
    }
  };
  const nebulaColors = ['rgba(96,58,205,0.30)', 'rgba(24,110,175,0.27)', 'rgba(172,50,128,0.21)', 'rgba(20,128,112,0.23)', 'rgba(205,125,45,0.12)', 'rgba(120,40,170,0.22)'];
  // The deepest wash first: three continent-sized veils that give the sky
  // a sense of rooms within rooms when the layers slide at different rates.
  for (let i = 0; i < 3; i++) {
    const x = rng.range(0, 1024);
    const y = rng.range(0, 1024);
    const r = rng.range(430, 600);
    const color = rng.pick(nebulaColors);
    wrapped((dx, dy) => {
      const grad = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      grad.addColorStop(0, color.replace(/[\d.]+\)$/, '0.13)'));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    });
  }
  for (let i = 0; i < 24; i++) {
    const x = rng.range(0, 1024);
    const y = rng.range(0, 1024);
    const r = rng.range(140, 430);
    const color = rng.pick(nebulaColors);
    wrapped((dx, dy) => {
      const grad = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    });
  }
  // Distant galaxies: four faint tilted smudges, each a soft elliptical
  // glow with a brighter heart — depth you feel rather than notice.
  for (let i = 0; i < 4; i++) {
    const x = rng.range(0, 1024);
    const y = rng.range(0, 1024);
    const tilt = rng.range(0, Math.PI);
    const len = rng.range(46, 84);
    const tint = rng.pick(['190,205,255', '255,214,170', '205,180,255']);
    wrapped((dx, dy) => {
      ctx.save();
      ctx.translate(x + dx, y + dy);
      ctx.rotate(tilt);
      ctx.scale(1, 0.36);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, len);
      grad.addColorStop(0, `rgba(${tint},0.20)`);
      grad.addColorStop(0.35, `rgba(${tint},0.08)`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, len, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  // Three loose star clusters: knots where the sky feels inhabited.
  for (let c = 0; c < 3; c++) {
    const cx = rng.range(0, 1024);
    const cy = rng.range(0, 1024);
    for (let i = 0; i < 62; i++) {
      const x = cx + rng.range(-95, 95);
      const y = cy + rng.range(-95, 95);
      const s = rng.range(0.6, 1.9);
      ctx.globalAlpha = rng.range(0.35, 0.95);
      ctx.fillStyle = rng.pick(['#ffffff', '#cfe0ff', '#ffe9c4']);
      wrapped((dx, dy) => ctx.fillRect(x + dx, y + dy, s, s));
    }
  }
  // The dust between stars: hundreds of near-invisible points that keep
  // the dark from ever reading as flat black.
  for (let i = 0; i < 420; i++) {
    const x = rng.range(0, 1024);
    const y = rng.range(0, 1024);
    ctx.globalAlpha = rng.range(0.07, 0.2);
    ctx.fillStyle = rng.pick(['#cfe0ff', '#ffffff', '#ffe9c4']);
    wrapped((dx, dy) => ctx.fillRect(x + dx, y + dy, 0.6, 0.6));
  }
  for (let i = 0; i < 860; i++) {
    const bright = rng.chance(0.14);
    const x = rng.range(0, 1024);
    const y = rng.range(0, 1024);
    ctx.globalAlpha = rng.range(0.25, bright ? 1 : 0.75);
    ctx.fillStyle = bright ? '#ffffff' : rng.pick(['#cfe0ff', '#ffe9c4', '#9fc4ff', '#ffc7e3', '#b8ffe9']);
    const s = bright ? rng.range(1.4, 2.5) : rng.range(0.5, 1.35);
    wrapped((dx, dy) => ctx.fillRect(x + dx, y + dy, s, s));
    if (bright && rng.chance(0.45)) {
      // A cross sparkle on the brightest stars.
      ctx.globalAlpha *= 0.55;
      wrapped((dx, dy) => {
        ctx.fillRect(x + dx - s * 2.6, y + dy + s * 0.32, s * 5.2, s * 0.36);
        ctx.fillRect(x + dx + s * 0.32, y + dy - s * 2.6, s * 0.36, s * 5.2);
      });
    }
  }
  ctx.globalAlpha = 1;
  return canvas;
}

export function siteSurveyRange(site) {
  return site.radius + SHIP.surveyRangePad;
}
