// hud.js — the survey console drawn over the world: fuel and hull readouts,
// the charter's progress, the discovery log, the minimap, and the full-screen
// moments (title, depot trading, run summary). The fiction is a ledger kept
// by a guild of cartographers, and the interface dresses like one: brass,
// ink and careful columns.

import { PALETTES, WORLD } from './config.js';
import { clamp } from './random.js';

const UI = '"Segoe UI", system-ui, sans-serif';
const MONO = 'Consolas, "Liberation Mono", monospace';
const SERIF = 'Georgia, "Times New Roman", serif';

function panel(ctx, x, y, w, h, title) {
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(13, 22, 42, 0.82)');
  grad.addColorStop(1, 'rgba(6, 10, 20, 0.82)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  // A hairline of light along the top edge — glass over ink.
  ctx.fillStyle = 'rgba(190, 225, 255, 0.10)';
  ctx.fillRect(x + 1, y + 1, w - 2, 1);
  ctx.strokeStyle = 'rgba(110, 231, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.8)';
  ctx.beginPath();
  ctx.moveTo(x, y + 10); ctx.lineTo(x, y); ctx.lineTo(x + 10, y);
  ctx.moveTo(x + w - 10, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - 10);
  ctx.stroke();
  if (title) {
    ctx.font = '600 10px ' + UI;
    ctx.fillStyle = 'rgba(255, 209, 102, 0.9)';
    ctx.fillText(title, x + 10, y + 14);
  }
}

function bar(ctx, x, y, w, h, frac, color, back = 'rgba(255,255,255,0.10)', color2 = null) {
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  const fw = w * clamp(frac, 0, 1);
  if (fw <= 0) return;
  if (color2) {
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color2);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = color;
  }
  ctx.fillRect(x, y, fw, h);
  // Sheen on the fill's top half and a bright cap at its leading edge.
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(x, y, fw, Math.max(1, h * 0.38));
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(x + fw - 1.5, y, 1.5, h);
}

function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function drawHud(ctx, view) {
  const { w, h, ship, data, score, ledger, sector, clock, scanner, charter, contracts } = view;

  // — Ship status, top left. Fuel is the number the whole game turns on, so
  // it gets the biggest bar and a plain figure beside it.
  panel(ctx, 14, 14, 292, 128, 'SURVEY CUTTER — SHIP’S STATE');
  ctx.font = '600 12px ' + UI;
  ctx.fillStyle = PALETTES.ink;
  ctx.fillText('FUEL', 24, 52);
  const lowFuel = ship.fuel / ship.fuelMax < 0.25;
  const fuelColor = lowFuel && Math.sin(clock * 7) > 0 ? '#ff6b7a' : PALETTES.fuel;
  bar(ctx, 62, 42, 150, 12, ship.fuel / ship.fuelMax, fuelColor, 'rgba(255,255,255,0.10)', fuelColor === PALETTES.fuel ? '#ff8a3c' : null);
  ctx.font = '700 13px ' + MONO;
  ctx.fillStyle = fuelColor;
  ctx.fillText(`${Math.ceil(ship.fuel)} / ${ship.fuelMax}`, 220, 53);
  ctx.font = '600 12px ' + UI;
  ctx.fillStyle = PALETTES.ink;
  ctx.fillText('HULL', 24, 76);
  bar(ctx, 62, 66, 150, 12, ship.hull / 100, ship.hull > 35 ? PALETTES.good : '#ff6b7a', 'rgba(255,255,255,0.10)', ship.hull > 35 ? '#2fbf71' : null);
  ctx.font = '700 13px ' + MONO;
  ctx.fillStyle = PALETTES.ink;
  ctx.fillText(`${Math.ceil(ship.hull)}`, 220, 77);
  ctx.font = '600 12px ' + UI;
  ctx.fillStyle = PALETTES.ink;
  ctx.fillText('DATA', 24, 100);
  ctx.font = '700 15px ' + MONO;
  ctx.fillStyle = PALETTES.data;
  ctx.shadowBlur = 8;
  ctx.shadowColor = 'rgba(110,231,255,0.55)';
  ctx.fillText(`◆ ${data}`, 62, 101);
  ctx.shadowBlur = 0;
  ctx.font = '10.5px ' + MONO;
  ctx.fillStyle = PALETTES.dim;
  if (!lowFuel) ctx.fillText(`speed ${Math.round(ship.speed)} · T+${formatClock(clock)} · score ${score}`, 24, 124);
  if (lowFuel) {
    ctx.font = '700 12px ' + UI;
    ctx.fillStyle = '#ff6b7a';
    ctx.fillText('⚠ FUEL LOW — chart a course to pods or the Depot', 24, 124);
  }

  // — The charter, top right: what the Guild is paying to have charted.
  const cw = 340;
  panel(ctx, w - cw - 14, 14, cw, 92, `SECTOR ${sector} — SURVEY CHARTER`);
  ctx.font = '12px ' + UI;
  ctx.fillStyle = PALETTES.ink;
  ctx.fillText(`Worlds catalogued`, w - cw + 2, 52);
  ctx.font = '700 12px ' + MONO;
  ctx.fillText(`${charter.planets} / ${WORLD.charterPlanets}`, w - 66, 52);
  bar(ctx, w - cw + 2, 58, cw - 24, 7, charter.planets / WORLD.charterPlanets, '#6ee7ff', 'rgba(255,255,255,0.10)', '#2f9fd8');
  ctx.font = '12px ' + UI;
  ctx.fillText(`Anomalies catalogued`, w - cw + 2, 82);
  ctx.font = '700 12px ' + MONO;
  ctx.fillText(`${charter.anomalies} / ${WORLD.charterAnomalies}`, w - 66, 82);
  bar(ctx, w - cw + 2, 88, cw - 24, 7, charter.anomalies / WORLD.charterAnomalies, '#ffd166', 'rgba(255,255,255,0.10)', '#f0a832');

  // — The Guild's posted work, under the charter: three contracts a sector,
  // each with its progress and its price, so the next move is always being
  // made against work someone is waiting for. A met contract stamps itself
  // gold and stays on the board until the sector turns.
  let belowCharter = 116;
  if (contracts && contracts.posted.length > 0) {
    const ch = 28 + contracts.posted.length * 17;
    panel(ctx, w - cw - 14, belowCharter, cw, ch, 'GUILD CONTRACTS — POSTED WORK');
    contracts.posted.forEach((contract, i) => {
      const y = belowCharter + 36 + i * 17;
      ctx.font = '11px ' + MONO;
      ctx.fillStyle = contract.done ? '#ffd166' : 'rgba(220,234,255,0.92)';
      const title = contract.title.length > 34 ? contract.title.slice(0, 33) + '…' : contract.title;
      ctx.fillText(contract.done ? `✓ ${title}` : `▸ ${title}`, w - cw - 4, y);
      ctx.textAlign = 'right';
      ctx.font = '700 11px ' + MONO;
      ctx.fillStyle = contract.done ? '#ffd166' : PALETTES.data;
      ctx.fillText(contract.done ? `◆ ${contract.reward}` : `${contract.progress}/${contract.need}  ◆ ${contract.reward}`, w - 24, y);
      ctx.textAlign = 'left';
    });
    belowCharter += ch + 10;
  }

  // — The ledger log, right side under the contracts: what was found, newest
  // first, in the keeper's hand. The column is wide and the keeper's notes
  // run a size smaller, so a whole entry — name, worth and all — fits on
  // its line instead of trailing off.
  const logLines = ledger.log.slice(0, 7);
  if (logLines.length > 0) {
    const lh = 26 + logLines.length * 17;
    panel(ctx, w - cw - 14, belowCharter, cw, lh, 'LEDGER — RECENT ENTRIES');
    logLines.forEach((line, i) => {
      const note = line.startsWith('  ');
      ctx.font = (note ? '10px ' : '11px ') + MONO;
      ctx.fillStyle = i === 0 ? '#ffe9a8' : 'rgba(200,216,240,0.78)';
      const text = line.length > 46 ? line.slice(0, 45) + '…' : line;
      ctx.fillText(text, w - cw - 4, belowCharter + 34 + i * 17);
    });
  }

  drawMinimap(ctx, view);
  drawScannerState(ctx, view);
}

function drawMinimap(ctx, view) {
  const { w, h, world, ship, now, waypoint } = view;
  const size = 168;
  const x = w - size - 14;
  const y = h - size - 14;
  panel(ctx, x, y, size, size, 'SECTOR MAP');
  const inner = size - 16;
  const ox = x + 8;
  const oy = y + 20;
  const scale = inner / world.size;
  ctx.fillStyle = 'rgba(10, 18, 36, 0.9)';
  ctx.fillRect(ox, oy, inner, inner - 12);
  // Charted worlds: pale until catalogued, gold after.
  for (const p of world.planets) {
    ctx.fillStyle = p.surveyed ? '#ffd166' : 'rgba(190,210,240,0.75)';
    ctx.beginPath();
    ctx.arc(ox + p.x * scale, oy + p.y * scale, p.surveyed ? 3 : 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of world.anomalies) {
    if (!a.surveyed && a.revealedUntil <= now) continue;
    ctx.fillStyle = a.surveyed ? '#ffd166' : '#ffec9e';
    const ax = ox + a.x * scale;
    const ay = oy + a.y * scale;
    ctx.fillRect(ax - 2, ay - 2, 4, 4);
  }
  // The depot, a small square of home.
  ctx.fillStyle = '#6ee7ff';
  ctx.fillRect(ox + world.depot.x * scale - 3, oy + world.depot.y * scale - 3, 6, 6);
  // Waypoint cross.
  if (waypoint) {
    ctx.strokeStyle = '#ff6b7a';
    ctx.lineWidth = 1.4;
    const wx = ox + waypoint.x * scale;
    const wy = oy + waypoint.y * scale;
    ctx.beginPath();
    ctx.moveTo(wx - 5, wy); ctx.lineTo(wx + 5, wy);
    ctx.moveTo(wx, wy - 5); ctx.lineTo(wx, wy + 5);
    ctx.stroke();
  }
  // The ship, a heading tick.
  ctx.save();
  ctx.translate(ox + ship.x * scale, oy + ship.y * scale);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(6, 0); ctx.lineTo(-4, -3.4); ctx.lineTo(-4, 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawScannerState(ctx, view) {
  const { w, h, scanner } = view;
  const x = 24;
  const y = h - 40;
  ctx.font = '600 12px ' + UI;
  if (scanner.ready) {
    ctx.fillStyle = PALETTES.data;
    ctx.fillText('◉ SCANNER READY — SPACE to ping', x, y);
  } else {
    ctx.fillStyle = PALETTES.dim;
    ctx.fillText('◎ scanner recharging…', x, y);
  }
  ctx.font = '11px ' + UI;
  ctx.fillStyle = 'rgba(150,170,200,0.6)';
  ctx.fillText('W thrust · A/D steer · S brake · SHIFT boost · E survey / dock · SPACE ping · M mute · P pause', x, y + 18);
}

// The moment a discovery lands: a brass-ruled card slides in at the top.
export function drawBanner(ctx, view) {
  const { w, banner } = view;
  if (!banner) return;
  const t = banner.age / banner.ttl; // 0..1
  const slide = banner.age < 0.3 ? banner.age / 0.3 : t > 0.85 ? (1 - t) / 0.15 : 1;
  const bw = Math.min(560, w - 80);
  const x = (w - bw) / 2;
  const y = 26 - (1 - slide) * 90;
  ctx.save();
  ctx.globalAlpha = Math.min(1, slide * 1.4);
  // The card lands in a spill of gold light, like a lamp swung over the page.
  const glow = ctx.createRadialGradient(x + bw / 2, y + 48, 20, x + bw / 2, y + 48, bw * 0.62);
  glow.addColorStop(0, 'rgba(255, 209, 102, 0.16)');
  glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - bw * 0.12, y - 60, bw * 1.24, 216);
  panel(ctx, x, y, bw, 96, '◆ NEW ENTRY IN THE LEDGER');
  ctx.font = '700 21px ' + SERIF;
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(banner.title, x + bw / 2, y + 44);
  ctx.font = 'italic 13px ' + SERIF;
  ctx.fillStyle = 'rgba(220,234,255,0.9)';
  ctx.fillText(banner.body, x + bw / 2, y + 66);
  ctx.font = '700 13px ' + MONO;
  ctx.fillStyle = PALETTES.data;
  ctx.fillText(`+${banner.data} DATA${banner.bonusText ? '   ·   ' + banner.bonusText : ''}`, x + bw / 2, y + 86);
  ctx.restore();
  ctx.textAlign = 'left';
}

// The current guided step of the first-minute onboarding, bottom centre.
export function drawPrompt(ctx, view) {
  const { w, h, prompt } = view;
  if (!prompt) return;
  ctx.font = '600 15px ' + UI;
  const text = prompt;
  const tw = ctx.measureText(text).width + 36;
  const x = (w - tw) / 2;
  const y = h - 86;
  ctx.fillStyle = 'rgba(7, 12, 24, 0.82)';
  ctx.fillRect(x, y, tw, 34);
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.65)';
  ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, 33);
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(text, w / 2, y + 22);
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, view) {
  const { w, h } = view;
  const grad = ctx.createRadialGradient(w / 2, h / 2, 80, w / 2, h / 2, Math.max(w, h) * 0.7);
  grad.addColorStop(0, 'rgba(4,8,18,0.55)');
  grad.addColorStop(1, 'rgba(4,8,18,0.87)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // A hearth-glow of guild gold behind the name, so the title sits in
  // warm light while the painted sky breathes around the edges.
  const glow = ctx.createRadialGradient(w / 2, h * 0.2 + 52, 30, w / 2, h * 0.2 + 52, 380);
  glow.addColorStop(0, 'rgba(255, 209, 102, 0.13)');
  glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(w / 2 - 380, h * 0.2 + 52 - 380, 760, 760);
  ctx.textAlign = 'center';
  ctx.font = '700 15px ' + MONO;
  ctx.fillStyle = '#ffd166';
  ctx.fillText('T H E   C A R T O G R A P H E R S ’   G U I L D   P R E S E N T S', w / 2, h * 0.2);
  ctx.font = '700 92px ' + SERIF;
  ctx.fillStyle = '#f4ecd8';
  ctx.shadowBlur = 26;
  ctx.shadowColor = 'rgba(255,209,102,0.35)';
  ctx.fillText('FAR LEDGER', w / 2, h * 0.2 + 96);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 19px ' + SERIF;
  ctx.fillStyle = 'rgba(220,234,255,0.92)';
  ctx.fillText('A survey of the unlit dark — chart the worlds, mind the fuel, write it all down.', w / 2, h * 0.2 + 136);
  ctx.font = '700 16.5px ' + UI;
  ctx.fillStyle = '#ffd166';
  ctx.fillText('GOAL — catalogue 6 worlds and 5 hidden anomalies, sell the data, then sail deeper. A dry tank ends the run.', w / 2, h * 0.2 + 164);
  ctx.font = '14.5px ' + UI;
  ctx.fillStyle = 'rgba(200,216,240,0.95)';
  const lines = [
    'Pilot the survey cutter through a sector of ten worlds and stranger things.',
    'Fuel is spent by thrust alone: burn hard to the rim and the rim pays in data —',
    'but a dry tank drifts, and a drifting ship writes no more entries.',
    'The Guild posts three contracts a sector: odd jobs that pay in data',
    'and bend your route — to one kind of world, out to the rim, home again.',
    '',
    'W thrust · A/D steer · S brake · SHIFT boost · SPACE scanner ping',
    'Hold E beside a world to survey it · Press E at the Depot to trade data for fuel, repairs and upgrades',
    'Click any point of the sector map to lay a waypoint.  M mutes, P pauses.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.2 + 196 + i * 24));
  ctx.font = '700 19px ' + UI;
  ctx.fillStyle = Math.sin(view.now * 3) > -0.2 ? '#ffd166' : 'rgba(255,209,102,0.45)';
  ctx.fillText('— press ENTER or click to launch —', w / 2, h * 0.2 + 196 + lines.length * 24 + 26);
  ctx.textAlign = 'left';
}

// The depot trading post. Rows are laid out by depotLayout so the mouse and
// the paint agree about where each offer sits.
export function depotLayout(w, h) {
  const pw = 520;
  const ph = 402;
  const x = (w - pw) / 2;
  const y = (h - ph) / 2;
  const rows = [];
  for (let i = 0; i < 6; i++) rows.push({ x: x + 22, y: y + 66 + i * 46, w: pw - 44, h: 38 });
  return { x, y, w: pw, h: ph, rows, closeY: y + ph - 34 };
}

export function drawDepot(ctx, view) {
  const { w, h, depot } = view;
  // A gentler dim than before: the painted sky and the station's own glow
  // stay in the room while the Guild does business.
  ctx.fillStyle = 'rgba(3,6,12,0.44)';
  ctx.fillRect(0, 0, w, h);
  const L = depotLayout(w, h);
  // Lamplight behind the counter: a soft gold-cyan bloom the panel sits in.
  const bloom = ctx.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, 470);
  bloom.addColorStop(0, 'rgba(255, 209, 102, 0.10)');
  bloom.addColorStop(0.55, 'rgba(110, 231, 255, 0.05)');
  bloom.addColorStop(1, 'rgba(110, 231, 255, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(w / 2 - 470, h / 2 - 470, 940, 940);
  panel(ctx, L.x, L.y, L.w, L.h, depot.sector ? `LEDGER DEPOT — SECTOR ${depot.sector} · THE GUILD’S TRADING POST` : 'LEDGER DEPOT — THE GUILD’S TRADING POST');
  // A gold inner rule, the brass inlay on the counter's edge.
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(L.x + 4.5, L.y + 4.5, L.w - 9, L.h - 9);
  ctx.font = '13px ' + UI;
  ctx.fillStyle = PALETTES.ink;
  ctx.fillText('Your data:', L.x + 22, L.y + 46);
  const dataText = `◆ ${depot.data}`;
  ctx.font = '700 14px ' + MONO;
  ctx.fillStyle = '#ffd166';
  ctx.shadowBlur = 7;
  ctx.shadowColor = 'rgba(255,209,102,0.5)';
  ctx.fillText(dataText, L.x + 92, L.y + 46);
  const dataW = ctx.measureText(dataText).width;
  ctx.shadowBlur = 0;
  ctx.font = '13px ' + UI;
  ctx.fillStyle = PALETTES.ink;
  ctx.fillText(`Fuel ${Math.ceil(depot.ship.fuel)}/${depot.ship.fuelMax}    Hull ${Math.ceil(depot.ship.hull)}/100`, L.x + 92 + dataW + 14, L.y + 46);
  depot.options.forEach((opt, i) => {
    const r = L.rows[i];
    const hover = view.mouse.x >= r.x && view.mouse.x <= r.x + r.w && view.mouse.y >= r.y && view.mouse.y <= r.y + r.h;
    const isVoyage = opt.label.startsWith('Sail to Sector');
    const fitted = opt.detail === 'fitted';
    if (opt.affordable) {
      const grad = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0);
      grad.addColorStop(0, isVoyage ? 'rgba(255,209,102,0.20)' : 'rgba(255,209,102,0.10)');
      grad.addColorStop(1, 'rgba(110,231,255,0.05)');
      ctx.fillStyle = hover ? 'rgba(110,231,255,0.16)' : grad;
    } else {
      ctx.fillStyle = hover ? 'rgba(110,231,255,0.10)' : 'rgba(255,255,255,0.045)';
    }
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = isVoyage ? 'rgba(255,209,102,0.75)' : opt.affordable ? 'rgba(110,231,255,0.4)' : 'rgba(255,255,255,0.12)';
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    if (opt.affordable) {
      // A gold tick at the row's shoulder: this one can be had.
      ctx.fillStyle = isVoyage ? '#ffd166' : 'rgba(255,209,102,0.65)';
      ctx.fillRect(r.x, r.y, 3, r.h);
    }
    ctx.font = '700 14px ' + UI;
    ctx.fillStyle = opt.affordable ? '#ffe9a8' : 'rgba(160,175,200,0.5)';
    ctx.fillText(`[${i + 1}] ${opt.label}`, r.x + 12, r.y + 24);
    ctx.font = '12px ' + MONO;
    ctx.textAlign = 'right';
    if (fitted) {
      ctx.fillStyle = '#ffd166';
      ctx.fillText('✦ fitted', r.x + r.w - 12, r.y + 24);
    } else {
      ctx.fillText(opt.detail, r.x + r.w - 12, r.y + 24);
    }
    ctx.textAlign = 'left';
  });
  ctx.font = '600 13px ' + UI;
  ctx.fillStyle = PALETTES.dim;
  ctx.textAlign = 'center';
  ctx.fillText('click an offer or press its number · S or ESC to launch again', w / 2, L.closeY + 16);
  ctx.textAlign = 'left';
}

export function drawSummary(ctx, view) {
  const { w, h, summary } = view;
  ctx.fillStyle = 'rgba(3,6,12,0.78)';
  ctx.fillRect(0, 0, w, h);
  const pw = 620;
  const ph = 480;
  const x = (w - pw) / 2;
  const y = (h - ph) / 2;
  panel(ctx, x, y, pw, ph, summary.charterComplete ? 'SECTOR CHARTED — THE LEDGER CLOSES' : 'THE LEDGER CLOSES');
  ctx.textAlign = 'center';
  ctx.font = '700 30px ' + SERIF;
  ctx.fillStyle = '#f4ecd8';
  ctx.fillText(summary.headline, w / 2, y + 58);
  ctx.font = 'italic 14px ' + SERIF;
  ctx.fillStyle = 'rgba(220,234,255,0.85)';
  ctx.fillText(summary.reason, w / 2, y + 84);
  ctx.font = '14px ' + MONO;
  ctx.fillStyle = PALETTES.ink;
  summary.lines.forEach((line, i) => {
    ctx.fillText(line, w / 2, y + 122 + i * 24);
  });
  const listY = y + 122 + summary.lines.length * 24 + 22;
  ctx.font = '600 12px ' + UI;
  ctx.fillStyle = '#ffd166';
  ctx.fillText('— CATALOGUE —', w / 2, listY);
  ctx.font = '12.5px ' + MONO;
  ctx.fillStyle = 'rgba(210,224,246,0.92)';
  summary.catalogue.slice(0, 8).forEach((entry, i) => {
    ctx.fillText(`${entry.title}  ·  +${entry.data}`, w / 2, listY + 22 + i * 18);
  });
  if (summary.catalogue.length > 8) {
    ctx.fillText(`… and ${summary.catalogue.length - 8} more entries`, w / 2, listY + 22 + 8 * 18);
  }
  ctx.font = '700 16px ' + UI;
  ctx.fillStyle = '#ffd166';
  ctx.fillText(summary.footer, w / 2, y + ph - 22);
  ctx.textAlign = 'left';
}

export function drawPause(ctx, view) {
  const { w, h } = view;
  ctx.fillStyle = 'rgba(3,6,12,0.62)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.font = '700 40px ' + SERIF;
  ctx.fillStyle = '#f4ecd8';
  ctx.fillText('THE LEDGER WAITS', w / 2, h / 2 - 8);
  ctx.font = '14px ' + UI;
  ctx.fillStyle = PALETTES.dim;
  ctx.fillText('P to resume · the dark is patient', w / 2, h / 2 + 26);
  ctx.textAlign = 'left';
}
