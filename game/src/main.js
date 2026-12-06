// main.js — Far Ledger's conductor. It owns the run's state (title, flight,
// depot trading, the closing summary), the camera, collisions, the charter,
// the first-minute onboarding, and the staged ?shot= scenes the screenshots
// are taken from. Everything else is delegated: world.js builds the sector,
// ship.js flies, scanner.js pings, discoveries.js keeps the ledger,
// contracts.js posts the Guild's work, render.js and hud.js draw.

import { WORLD, SHIP, SCANNER, DEPOT, REWARDS } from './config.js';
import { makeRng, clamp, dist, wrapAngle } from './random.js';
import { generateSector, paintStarfield, siteSurveyRange } from './world.js';
import { Ship } from './ship.js';
import { Scanner } from './scanner.js';
import { Ledger, SurveyBeam } from './discoveries.js';
import { ContractBoard } from './contracts.js';
import { SMALL_FINDS } from './names.js';
import { Particles } from './particles.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import * as R from './render.js';
import * as H from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

let W = 0;
let Hh = 0;
function resize() {
  W = canvas.width = window.innerWidth;
  Hh = canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

const input = new Input(canvas);
const sound = new SoundBank();
const particles = new Particles();

const game = {
  state: shotMode === 'title' ? 'title' : 'title',
  paused: false,
  seed: Number(params.get('seed') || 7),
  sector: 1,
  world: null,
  starfield: null,
  ship: null,
  scanner: null,
  ledger: new Ledger(),
  contracts: new ContractBoard(),
  beam: new SurveyBeam(),
  data: 0,
  clock: 0,
  now: 0,
  camera: { x: 0, y: 0, w: W, h: Hh },
  shake: 0,
  banner: null,
  waypoint: null,
  charter: { planets: 0, anomalies: 0, complete: false, bonusPaid: false },
  upgrades: { tank: false, array: false, scoop: false },
  onboardingStep: 0,
  thrustTime: 0,
  damageCooldown: 0,
  adriftTime: 0,
  summary: null,
  depotOptions: [],
  rng: makeRng(1234),
};

function newSector(sectorNumber, seed) {
  const rng = makeRng(seed);
  game.world = generateSector(rng, sectorNumber);
  game.starfield = paintStarfield(makeRng(seed ^ 0x9e3779b9), game.world.size);
  game.sector = sectorNumber;
  game.charter = { planets: 0, anomalies: 0, complete: false, bonusPaid: false };
  const d = game.world.depot;
  game.ship = new Ship(d.x + 120, d.y + 40);
  game.ship.angle = -Math.PI / 2;
  if (game.upgrades.tank) game.ship.fuelMax = SHIP.fuelMax + 40;
  game.ship.fuel = game.ship.fuelMax;
  game.ship.hull = SHIP.hullMax;
  game.scanner = new Scanner(sound);
  if (game.upgrades.array) game.scanner.radiusBonus = 1.45;
  game.beam = new SurveyBeam();
  game.waypoint = null;
  game.banner = null;
  // The Guild posts this sector's contracts from the sector's own seed:
  // the same sector always offers the same work, at the sector's prices.
  game.contracts.post(makeRng(seed * 7919 + sectorNumber * 131), sectorNumber);
}

function startRun() {
  game.ledger = new Ledger();
  game.contracts = new ContractBoard();
  game.data = 0;
  game.clock = 0;
  game.upgrades = { tank: false, array: false, scoop: false };
  game.onboardingStep = 0;
  game.thrustTime = 0;
  newSector(1, game.seed);
  game.state = 'play';
  game.ledger.addLog('Launched from Ledger Depot. The dark, uncharted.');
  game.ledger.addLog('Charter posted: catalogue worlds and anomalies.');
}

function scoreNow() {
  return game.ledger.dataEarned + game.contracts.dataEarned + game.ledger.found * REWARDS.discoveryScore + (game.charter.bonusPaid ? REWARDS.charterBonus : 0);
}

// The Guild pays for finished work on the spot: the data lands in the
// purse, the payment is written into the ledger, and the stamp comes down.
function payContracts(met) {
  for (const contract of met) {
    game.data += contract.reward;
    game.ledger.notePayment(`◆ Contract met — ${contract.title}  +${contract.reward} data`);
  }
  if (met.length > 0) sound.contractMet();
}

function endRun(headline, reason) {
  game.state = 'over';
  sound.gameOver();
  const fuelBonus = Math.round(game.ship.fuel);
  const hullBonus = Math.round(game.ship.hull * 0.5);
  const total = scoreNow() + fuelBonus + hullBonus;
  game.summary = {
    headline,
    reason,
    charterComplete: game.charter.complete,
    lines: [
      `data written into the ledger .... ${game.ledger.dataEarned}`,
      `discoveries (${game.ledger.found}) × ${REWARDS.discoveryScore} ......... ${game.ledger.found * REWARDS.discoveryScore}`,
      game.contracts.honoured > 0 ? `guild contracts honoured (${game.contracts.honoured}) ... ${game.contracts.dataEarned}` : `guild contracts ................. 0`,
      game.charter.bonusPaid ? `charter bonus ................... ${REWARDS.charterBonus}` : `charter unfinished .............. 0`,
      `fuel unspent .................... ${fuelBonus}`,
      `hull unbroken ................... ${hullBonus}`,
      `FINAL SCORE .................... ${total}`,
    ],
    catalogue: game.ledger.entries,
    footer: game.charter.complete
      ? 'ENTER — sail the next, deeper sector · R — a fresh ledger'
      : 'R — open a fresh ledger · the dark will wait',
  };
}

function completeCharterIfReady() {
  const c = game.charter;
  if (!c.complete && c.planets >= WORLD.charterPlanets && c.anomalies >= WORLD.charterAnomalies) {
    c.complete = true;
    c.bonusPaid = true;
    game.data += REWARDS.charterBonus;
    sound.charterComplete();
    game.banner = {
      title: `SECTOR ${game.sector} CHARTED`,
      body: 'The Guild pays its bonus and opens a deeper page of the dark.',
      data: REWARDS.charterBonus,
      bonusText: 'dock at the Depot to jump sectors',
      age: 0,
      ttl: 5,
    };
    game.ledger.addLog(`◆ Charter complete — bonus +${REWARDS.charterBonus} data.`);
  }
}

function onDiscovery(site) {
  const entry = game.ledger.record(site, game.rng, game.sector);
  site.surveyed = true;
  game.data += entry.data;
  if (site.kind === 'planet') game.charter.planets++;
  else game.charter.anomalies++;
  if (entry.bonus) {
    if (entry.bonus.type === 'fuel') game.ship.refuel(entry.bonus.amount);
    if (entry.bonus.type === 'hull') game.ship.repair(entry.bonus.amount);
  }
  particles.burst(site.x, site.y, game.rng, '#ffd166', 46);
  sound.discovery();
  game.shake = Math.max(game.shake, 3);
  game.banner = { title: entry.title, body: entry.body, data: entry.data, bonusText: entry.bonus ? entry.bonus.text : null, age: 0, ttl: 4.2 };
  statusEl.textContent = `Discovery: ${entry.title}. ${entry.body}`;
  // A find is also progress on the Guild's posted work — and finished
  // work is paid before the charter is even checked.
  payContracts(game.contracts.advanceOnDiscovery(site));
  completeCharterIfReady();
}

// ——— depot ————————————————————————————————————————————————————————————————

function buildDepotOptions() {
  const ship = game.ship;
  const fuelMissing = Math.ceil(ship.fuelMax - ship.fuel);
  const hullMissing = Math.ceil(SHIP.hullMax - ship.hull);
  const options = [
    { label: 'Refuel the tank', detail: fuelMissing > 0 ? `${fuelMissing} fuel · ◆ ${fuelMissing * DEPOT.fuelPrice}` : 'tank full', cost: fuelMissing * DEPOT.fuelPrice, affordable: fuelMissing > 0 && game.data >= fuelMissing * DEPOT.fuelPrice, act: () => { game.data -= fuelMissing * DEPOT.fuelPrice; ship.refuel(fuelMissing); } },
    { label: 'Repair the hull', detail: hullMissing > 0 ? `${hullMissing} hull · ◆ ${hullMissing * DEPOT.hullPrice}` : 'hull sound', cost: hullMissing * DEPOT.hullPrice, affordable: hullMissing > 0 && game.data >= hullMissing * DEPOT.hullPrice, act: () => { game.data -= hullMissing * DEPOT.hullPrice; ship.repair(hullMissing); } },
    { label: 'Extended tank (+40 fuel)', detail: game.upgrades.tank ? 'fitted' : `◆ ${DEPOT.tankUpgradePrice}`, cost: DEPOT.tankUpgradePrice, affordable: !game.upgrades.tank && game.data >= DEPOT.tankUpgradePrice, act: () => { game.data -= DEPOT.tankUpgradePrice; game.upgrades.tank = true; ship.fuelMax += 40; ship.refuel(40); } },
    { label: 'Wide Array scanner (+45% reach)', detail: game.upgrades.array ? 'fitted' : `◆ ${DEPOT.arrayUpgradePrice}`, cost: DEPOT.arrayUpgradePrice, affordable: !game.upgrades.array && game.data >= DEPOT.arrayUpgradePrice, act: () => { game.data -= DEPOT.arrayUpgradePrice; game.upgrades.array = true; game.scanner.radiusBonus = 1.45; } },
    { label: 'Ion Scoop (richer helium pods)', detail: game.upgrades.scoop ? 'fitted' : `◆ ${DEPOT.scoopUpgradePrice}`, cost: DEPOT.scoopUpgradePrice, affordable: !game.upgrades.scoop && game.data >= DEPOT.scoopUpgradePrice, act: () => { game.data -= DEPOT.scoopUpgradePrice; game.upgrades.scoop = true; } },
    game.charter.complete
      ? { label: `Sail to Sector ${game.sector + 1} — deeper, richer, rougher`, detail: 'the charter is met', cost: 0, affordable: true, act: () => { jumpSector(); } }
      : { label: 'The deeper dark (locked)', detail: `charter: ${game.charter.planets}/${WORLD.charterPlanets} worlds · ${game.charter.anomalies}/${WORLD.charterAnomalies} anomalies`, cost: 0, affordable: false, act: () => {} },
  ];
  game.depotOptions = options;
  return options;
}

function jumpSector() {
  const keepData = game.data;
  newSector(game.sector + 1, game.seed + game.sector * 101);
  game.data = keepData;
  game.ship.fuel = game.ship.fuelMax;
  game.state = 'play';
  game.ledger.addLog(`Sailed into Sector ${game.sector}. The charts end here.`);
}

function openDepot() {
  buildDepotOptions();
  game.state = 'depot';
}

function buyOption(i) {
  const opt = game.depotOptions[i];
  if (!opt) return;
  if (!opt.affordable) {
    sound.denied();
    return;
  }
  opt.act();
  sound.buy();
  buildDepotOptions();
}

// ——— flight ———————————————————————————————————————————————————————————————

function nearestSurveyTarget() {
  const sites = [...game.world.planets, ...game.world.anomalies.filter((a) => game.scanner.isLit(a, game.now))];
  return game.beam.siteInRange(game.ship, sites);
}

function updatePlay(dt) {
  const ship = game.ship;
  const world = game.world;
  game.clock += dt;
  game.now += dt;
  game.damageCooldown = Math.max(0, game.damageCooldown - dt);

  const control = {
    turn: (input.isHeld('KeyA', 'ArrowLeft') ? -1 : 0) + (input.isHeld('KeyD', 'ArrowRight') ? 1 : 0),
    thrust: input.isHeld('KeyW', 'ArrowUp'),
    boost: input.isHeld('ShiftLeft', 'ShiftRight'),
    brake: input.isHeld('KeyS', 'ArrowDown'),
  };
  ship.update(dt, control, particles, game.rng);
  sound.setEngine(ship.throttle);

  // Keep the ship inside the sector; the edge pushes back like a tide.
  const m = 30;
  if (ship.x < m) { ship.x = m; ship.bounce(1, 0); }
  if (ship.y < m) { ship.y = m; ship.bounce(0, 1); }
  if (ship.x > world.size - m) { ship.x = world.size - m; ship.bounce(-1, 0); }
  if (ship.y > world.size - m) { ship.y = world.size - m; ship.bounce(0, -1); }

  // Scanner.
  if (input.wasPressed('Space')) {
    if (game.scanner.fire(ship, game.now)) {
      // the answer chime comes when the ring finds something (see onReveal)
    }
  }
  let answeredThisPing = false;
  game.scanner.update(dt, world, ship, game.now, () => {
    answeredThisPing = true;
  });
  if (answeredThisPing) sound.pingAnswer();

  // Surveying and docking both live on E: a press at the depot docks, a hold
  // beside a site surveys.
  const nearDepot = dist(ship.x, ship.y, world.depot.x, world.depot.y) < world.depot.radius + 52;
  if (nearDepot && input.wasPressed('KeyE')) {
    openDepot();
    return;
  }
  const target = nearestSurveyTarget();
  const surveying = game.beam.update(
    dt,
    ship,
    target,
    input.isHeld('KeyE'),
    target ? (target.kind === 'planet' ? SHIP.surveySeconds : SHIP.anomalySurveySeconds) : 1,
    sound,
  );
  if (surveying === 'done' && target) onDiscovery(target);
  game.surveyTarget = target;
  game.surveyProgress = game.beam.progress;

  // Helium pods.
  for (const pod of world.pods) {
    if (pod.taken) continue;
    if (dist(ship.x, ship.y, pod.x, pod.y) < SHIP.radius + pod.radius + 4) {
      pod.taken = true;
      const amount = REWARDS.podFuel + (game.upgrades.scoop ? 8 : 0);
      const got = ship.refuel(amount);
      if (got > 0) {
        sound.pickup();
        particles.burst(pod.x, pod.y, game.rng, '#ffb347', 14);
        game.ledger.addLog(`Helium pod siphoned. +${Math.round(got)} fuel.`);
        payContracts(game.contracts.advanceOnPod());
        // Now and then the drift between sites turns up a small find, and
        // the ledger writes that down too.
        if (game.rng.chance(0.3)) game.ledger.addLog(game.rng.pick(SMALL_FINDS));
      }
    }
  }

  collide(dt);
  particles.update(dt);

  // Onboarding: four small lessons, each dismissed by doing it once.
  if (game.onboardingStep === 0 && ship.thrusting) {
    game.thrustTime += dt;
    if (game.thrustTime > 1.1) game.onboardingStep = 1;
  } else if (game.onboardingStep === 1 && game.ledger.planetsFound > 0) game.onboardingStep = 2;
  else if (game.onboardingStep === 2 && game.scanner.pings.length === 0 && !game.scanner.ready) game.onboardingStep = 3;
  else if (game.onboardingStep === 3 && game.ledger.anomaliesFound > 0) game.onboardingStep = 4;

  // Endings.
  if (ship.hull <= 0) {
    endRun('THE CUTTER CAME APART', 'Rock and momentum keep what the ledger cannot. The Guild will send another ship.');
  } else if (ship.stranded) {
    game.adriftTime += dt;
    if (game.adriftTime > 2.5) endRun('ADRIFT, TANK DRY', 'The cutter drifts on, lights low, entries finished. Somewhere aboard, the ledger closes itself.');
  } else game.adriftTime = 0;

  if (game.banner) {
    game.banner.age += dt;
    if (game.banner.age > game.banner.ttl) game.banner = null;
  }
  game.shake = Math.max(0, game.shake - dt * 9);
}

function collide(dt) {
  const ship = game.ship;
  const world = game.world;
  const hit = (nx, ny, impactSpeed, damageScale, x, y) => {
    ship.bounce(nx, ny);
    if (impactSpeed > SHIP.collisionSafeSpeed && game.damageCooldown <= 0) {
      const damage = (impactSpeed - SHIP.collisionSafeSpeed) * damageScale;
      ship.hull = clamp(ship.hull - damage, 0, SHIP.hullMax);
      game.damageCooldown = 0.7;
      game.shake = Math.max(game.shake, Math.min(11, damage * 0.55));
      particles.sparks(x, y, game.rng, 18);
      sound.thud(damage / 30);
      game.ledger.addLog(`Impact. Hull at ${Math.ceil(ship.hull)}.`);
    }
  };
  for (const planet of world.planets) {
    const d = dist(ship.x, ship.y, planet.x, planet.y);
    const min = planet.radius + SHIP.radius;
    if (d < min && d > 0.001) {
      const nx = (ship.x - planet.x) / d;
      const ny = (ship.y - planet.y) / d;
      const impact = Math.abs(ship.vx * nx + ship.vy * ny);
      ship.x = planet.x + nx * min;
      ship.y = planet.y + ny * min;
      hit(nx, ny, impact, 0.055, ship.x, ship.y);
    }
  }
  for (const belt of world.belts) {
    for (const rock of belt.rocks) {
      const d = dist(ship.x, ship.y, rock.x, rock.y);
      const min = rock.radius + SHIP.radius;
      if (d < min && d > 0.001) {
        const nx = (ship.x - rock.x) / d;
        const ny = (ship.y - rock.y) / d;
        const impact = Math.abs(ship.vx * nx + ship.vy * ny);
        ship.x = rock.x + nx * min;
        ship.y = rock.y + ny * min;
        hit(nx, ny, impact, 0.075, ship.x, ship.y);
      }
    }
  }
  // The depot is a gentle place: brush it and you simply moor.
  const dd = dist(ship.x, ship.y, world.depot.x, world.depot.y);
  const dmin = world.depot.radius + SHIP.radius - 16;
  if (dd < dmin && dd > 0.001) {
    const nx = (ship.x - world.depot.x) / dd;
    const ny = (ship.y - world.depot.y) / dd;
    ship.x = world.depot.x + nx * dmin;
    ship.y = world.depot.y + ny * dmin;
    ship.bounce(nx, ny, 0.2);
  }
}

// ——— drawing ——————————————————————————————————————————————————————————————

function currentPrompt() {
  if (game.state !== 'play') return null;
  const steps = [
    '✦ Hold W to thrust — feel her drift. The Guild is watching the fuel gauge.',
    '✦ Fly to a world and hold E beside it to survey — write your first entry.',
    '✦ Press SPACE — ping the scanner, and listen for what answers.',
    '✦ Gold diamonds are unlisted finds. Survey one: they pay the best data.',
  ];
  if (game.onboardingStep < steps.length) return steps[game.onboardingStep];
  if (!game.charter.complete) {
    return `◆ GOAL — catalogue ${game.charter.planets}/${WORLD.charterPlanets} worlds · ${game.charter.anomalies}/${WORLD.charterAnomalies} anomalies, sell the data, sail deeper.`;
  }
  return 'Charter complete — dock at the Depot (E) and sail for the deeper dark.';
}

function draw() {
  const cam = game.camera;
  cam.w = W;
  cam.h = Hh;
  const ship = game.ship;
  // Camera: follow with a lean into the velocity, plus shake. Staged
  // screenshot scenes and the title backdrop keep the camera where they
  // put it instead of chasing the ship.
  if (!shotMode && game.state !== 'title') {
    const lookX = ship.x + ship.vx * 0.42 - W / 2;
    const lookY = ship.y + ship.vy * 0.42 - Hh / 2;
    cam.x += (lookX - cam.x) * 0.12;
    cam.y += (lookY - cam.y) * 0.12;
    cam.x = clamp(cam.x, -80, game.world.size - W + 80);
    cam.y = clamp(cam.y, -80, game.world.size - Hh + 80);
  }
  const shX = game.shake ? game.rng.range(-game.shake, game.shake) : 0;
  const shY = game.shake ? game.rng.range(-game.shake, game.shake) : 0;
  const view = { ...cam, x: cam.x + shX, y: cam.y + shY };

  R.renderFlags.hideLabels = game.state === 'title';
  R.drawBackground(ctx, view, game.starfield);
  const world = game.world;
  for (const belt of world.belts) for (const rock of belt.rocks) R.drawAsteroid(ctx, rock, view, game.now);
  for (const pod of world.pods) R.drawPod(ctx, pod, view, game.now);
  for (const planet of world.planets) R.drawPlanet(ctx, planet, view, game.now);
  for (const anomaly of world.anomalies) {
    R.drawAnomaly(ctx, anomaly, view, game.now, game.scanner.isLit(anomaly, game.now));
  }
  R.drawDepot(ctx, world.depot, view, game.now);
  game.scanner.draw(ctx, view);
  particles.draw(ctx, view);
  if (game.surveyTarget && game.beam.progress > 0) {
    R.drawSurveyRing(ctx, ship, game.surveyTarget, game.beam.progress, view);
  }
  R.drawShip(ctx, ship, view, game.now);
  drawWaypoint(ctx, view);

  if (game.state === 'title') {
    H.drawTitle(ctx, { w: W, h: Hh, now: game.now });
    return;
  }
  const hudView = {
    w: W, h: Hh, ship, data: game.data, score: scoreNow(), ledger: game.ledger,
    sector: game.sector, clock: game.clock, scanner: game.scanner, world,
    now: game.now, waypoint: game.waypoint, charter: game.charter,
    contracts: game.contracts,
  };
  H.drawHud(ctx, hudView);
  H.drawBanner(ctx, { w: W, banner: game.banner });
  H.drawPrompt(ctx, { w: W, h: Hh, prompt: currentPrompt() });
  if (game.state === 'depot') {
    H.drawDepot(ctx, { w: W, h: Hh, depot: { data: game.data, ship, options: game.depotOptions, sector: game.sector }, mouse: input.mouse });
  }
  if (game.state === 'over') {
    H.drawSummary(ctx, { w: W, h: Hh, summary: game.summary });
  }
  if (game.paused) H.drawPause(ctx, { w: W, h: Hh });
}

function drawWaypoint(ctx, view) {
  const wp = game.waypoint;
  if (!wp || game.state !== 'play') return;
  const sx = wp.x - view.x;
  const sy = wp.y - view.y;
  const d = Math.round(dist(game.ship.x, game.ship.y, wp.x, wp.y));
  ctx.strokeStyle = '#ff6b7a';
  ctx.lineWidth = 1.6;
  if (sx >= 0 && sx <= view.w && sy >= 0 && sy <= view.h) {
    ctx.beginPath();
    ctx.moveTo(sx - 9, sy); ctx.lineTo(sx + 9, sy);
    ctx.moveTo(sx, sy - 9); ctx.lineTo(sx, sy + 9);
    ctx.stroke();
    ctx.font = '11px Consolas, monospace';
    ctx.fillStyle = '#ff9aa5';
    ctx.fillText(`${d}u`, sx + 13, sy + 4);
  } else {
    // Edge arrow: the marker rides the screen rim, pointing the way.
    const cx = view.w / 2;
    const cy = view.h / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const ex = cx + Math.cos(ang) * (Math.min(view.w, view.h) / 2 - 44);
    const ey = cy + Math.sin(ang) * (Math.min(view.w, view.h) / 2 - 44);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.fillStyle = '#ff6b7a';
    ctx.beginPath();
    ctx.moveTo(13, 0); ctx.lineTo(-8, -7); ctx.lineTo(-8, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = '11px Consolas, monospace';
    ctx.fillStyle = '#ff9aa5';
    ctx.fillText(`${d}u`, ex - 12, ey - 14);
  }
}

// ——— the loop —————————————————————————————————————————————————————————————

let last = performance.now();
function frame(t) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.033, (t - last) / 1000);
  last = t;
  if (shotMode) dt = 0; // staged scenes hold still for their portrait

  if (!game.paused && game.state === 'play') updatePlay(dt);
  else if (game.state === 'title') game.now += Math.min(0.033, dt || 0.016);
  else if (game.state === 'depot' || game.state === 'over') game.now += dt;

  // Global keys.
  if (game.state === 'title' && (input.wasPressed('Enter') || input.mouse.clicked)) {
    sound.unlock();
    startRun();
  } else if (game.state === 'play') {
    if (input.wasPressed('KeyM')) {
      sound.unlock();
      sound.setMuted(!sound.muted);
    }
    if (input.wasPressed('KeyP')) game.paused = !game.paused;
    if (input.mouse.clicked) {
      // Clicks on the minimap lay a waypoint; clicks in the world do too.
      const mm = { x: W - 182, y: Hh - 182, size: 168 };
      if (input.mouse.clickX >= mm.x && input.mouse.clickX <= mm.x + mm.size && input.mouse.clickY >= mm.y && input.mouse.clickY <= mm.y + mm.size) {
        const fx = (input.mouse.clickX - (mm.x + 8)) / (mm.size - 16);
        const fy = (input.mouse.clickY - (mm.y + 20)) / (mm.size - 28);
        game.waypoint = { x: clamp(fx, 0, 1) * game.world.size, y: clamp(fy, 0, 1) * game.world.size };
      } else {
        game.waypoint = { x: game.camera.x + input.mouse.clickX, y: game.camera.y + input.mouse.clickY };
      }
    }
    if (input.wasPressed('KeyC')) game.waypoint = null;
  } else if (game.state === 'depot') {
    if (input.wasPressed('KeyS', 'Escape')) game.state = 'play';
    for (let i = 0; i < 6; i++) {
      if (input.wasPressed(`Digit${i + 1}`)) buyOption(i);
    }
    if (input.mouse.clicked) {
      const L = H.depotLayout(W, Hh);
      L.rows.forEach((r, i) => {
        if (input.mouse.clickX >= r.x && input.mouse.clickX <= r.x + r.w && input.mouse.clickY >= r.y && input.mouse.clickY <= r.y + r.h) buyOption(i);
      });
    }
    if (game.state === 'depot') buildDepotOptions();
  } else if (game.state === 'over') {
    if (input.wasPressed('KeyR')) startRun();
    if (input.wasPressed('Enter') && game.charter.complete) {
      game.seed += 77;
      jumpSector();
      game.state = 'play';
    }
  }
  if (input.wasPressed('KeyW', 'Space', 'Enter') || input.mouse.clicked) sound.unlock();

  draw();
  input.endFrame();
}

// ——— staged scenes for the screenshots ————————————————————————————————————

function stageShot() {
  const seed = game.seed;
  newSector(1, seed);
  const world = game.world;
  const ship = game.ship;
  game.state = 'play';
  game.now = 12;

  if (shotMode === 'title') {
    game.state = 'title';
    // Backdrop: the depot's wheel upper right, a ringed world low left —
    // a diagonal of places behind the words, clear of the text block.
    game.camera.x = world.depot.x - W / 2 - 430;
    game.camera.y = world.depot.y - Hh / 2 + 120;
    const backdrop = world.planets.find((p) => p.ringed) || world.planets[1];
    backdrop.radius = Math.max(backdrop.radius, 104);
    backdrop.x = game.camera.x + 250;
    backdrop.y = game.camera.y + Hh - 110;
    draw();
    window.__shotReady = true;
    return;
  }
  game.onboardingStep = 4; // staged scenes are mid-run: show the charter line
  // Give the ledger a past: four worlds and three anomalies already written.
  const rng = makeRng(seed * 31 + 5);
  const pastPlanets = [...world.planets].sort((a, b) => dist(a.x, a.y, ship.x, ship.y) - dist(b.x, b.y, ship.x, ship.y)).slice(0, 4);
  for (const p of pastPlanets) {
    p.surveyed = true;
    game.ledger.record(p, rng, 1);
    game.charter.planets++;
  }
  const pastAnomalies = world.anomalies.slice(0, 3);
  for (const a of pastAnomalies) {
    a.surveyed = true;
    game.ledger.record(a, rng, 1);
    game.charter.anomalies++;
  }
  game.data = game.ledger.dataEarned;
  // …and a past with the Guild, too: one contract already met and paid,
  // a second under way on the board.
  const board = game.contracts;
  if (board.posted.length > 0) {
    const met = board.posted[0];
    met.progress = met.need;
    met.done = true;
    board.honoured++;
    board.dataEarned += met.reward;
    game.ledger.notePayment(`◆ Contract met — ${met.title}  +${met.reward} data`);
    if (board.posted[1]) board.posted[1].progress = Math.min(1, board.posted[1].need - 1);
    game.data = game.ledger.dataEarned + board.dataEarned;
  }
  game.clock = 187;
  ship.fuel = 68;
  ship.hull = 86;

  const ringed = world.planets.find((p) => p.ringed && !p.surveyed) || world.planets[3];

  if (shotMode === 'cover') {
    // The hero frame: the cutter under way beside a ringed world, its ping
    // still rolling outward, a woken anomaly glowing above, rock and helium
    // at the edges — the whole game in one picture.
    ship.x = ringed.x - ringed.radius - 150;
    ship.y = ringed.y + 60;
    ship.angle = 0.5;
    ship.throttle = 0.65;
    ship.vx = Math.cos(0.5) * 150;
    ship.vy = Math.sin(0.5) * 150;
    game.scanner.pings.push({ x: ship.x, y: ship.y, r: 330 });
    game.scanner.pings.push({ x: ship.x, y: ship.y, r: 205 });
    const lit = world.anomalies.find((s) => !s.surveyed);
    lit.x = ship.x + 330;
    lit.y = ship.y - 285;
    lit.revealedUntil = 999;
    const belt = world.belts[0];
    for (const rock of belt.rocks) {
      rock.x = ship.x - 520 + (rock.x - belt.x) * 0.8;
      rock.y = ship.y + 330 + (rock.y - belt.y) * 0.8;
    }
    world.pods[0].x = ship.x - 260;
    world.pods[0].y = ship.y - 190;
    world.pods[0].taken = false;
    world.pods[1].x = ringed.x - 40;
    world.pods[1].y = ringed.y + ringed.radius + 130;
    world.pods[1].taken = false;
    game.camera.x = ship.x - W / 2 + 120;
    game.camera.y = ship.y - Hh / 2;
    game.waypoint = { x: ringed.x, y: ringed.y };
  } else if (shotMode === 'discovery') {
    // The moment a find lands: banner up, gold bursting, the ping's ring
    // still washing over the site, a world's limb watching from the corner.
    const a = world.anomalies.find((s) => !s.surveyed && (s.anomalyKind.glyph === 'bloom' || s.anomalyKind.glyph === 'stones'))
      || world.anomalies.find((s) => !s.surveyed) || world.anomalies[3];
    a.revealedUntil = 9999;
    ship.x = a.x - 105;
    ship.y = a.y + 34;
    ship.angle = 0.9;
    ship.throttle = 0.3;
    ship.vx = Math.cos(0.9) * 60;
    ship.vy = Math.sin(0.9) * 60;
    game.scanner.pings.push({ x: ship.x, y: ship.y, r: 150 });
    game.scanner.pings.push({ x: ship.x, y: ship.y, r: 92 });
    const limb = world.planets.find((p) => !p.surveyed && p !== ringed) || world.planets[4];
    limb.radius = Math.max(limb.radius, 110);
    limb.x = a.x - 620;
    limb.y = a.y + 380;
    const entry = game.ledger.record(a, rng, 1);
    a.surveyed = true;
    game.charter.anomalies++;
    game.data += entry.data;
    game.banner = { title: entry.title, body: entry.body, data: entry.data, bonusText: null, age: 1, ttl: 99 };
    particles.burst(a.x, a.y, rng, '#ffd166', 64);
    game.camera.x = ship.x - W / 2;
    game.camera.y = ship.y - Hh / 2;
  } else if (shotMode === 'depot') {
    // The deep end of the game: Sector 3, charter met, every upgrade
    // fitted, two of the Guild's contracts already honoured, the tank low
    // and the hull scarred — and the way deeper open.
    game.ledger = new Ledger();
    game.contracts = new ContractBoard();
    game.upgrades = { tank: true, array: true, scoop: true };
    newSector(3, seed + 202);
    const w2 = game.world;
    const s2 = game.ship;
    const rng2 = makeRng(seed * 47 + 9);
    const donePlanets = [...w2.planets].sort((a, b) => dist(a.x, a.y, s2.x, s2.y) - dist(b.x, b.y, s2.x, s2.y)).slice(0, WORLD.charterPlanets);
    for (const p of donePlanets) {
      p.surveyed = true;
      game.ledger.record(p, rng2, 3);
    }
    const doneAnomalies = w2.anomalies.slice(0, WORLD.charterAnomalies);
    for (const a of doneAnomalies) {
      a.surveyed = true;
      game.ledger.record(a, rng2, 3);
    }
    game.charter.planets = WORLD.charterPlanets;
    game.charter.anomalies = WORLD.charterAnomalies;
    game.charter.complete = true;
    game.charter.bonusPaid = true;
    const board3 = game.contracts;
    for (const contract of board3.posted.slice(0, 2)) {
      contract.progress = contract.need;
      contract.done = true;
      board3.honoured++;
      board3.dataEarned += contract.reward;
      game.ledger.notePayment(`◆ Contract met — ${contract.title}  +${contract.reward} data`);
    }
    if (board3.posted[2]) board3.posted[2].progress = Math.min(1, board3.posted[2].need - 1);
    game.data = game.ledger.dataEarned + board3.dataEarned + REWARDS.charterBonus + 700;
    game.clock = 412;
    s2.x = w2.depot.x + 130;
    s2.y = w2.depot.y + 30;
    s2.fuel = 41;
    s2.hull = 64;
    game.camera.x = w2.depot.x - W / 2;
    game.camera.y = w2.depot.y - Hh / 2;
    openDepot();
  }
  draw();
  window.__shotReady = true;
}

if (shotMode) {
  stageShot();
} else {
  newSector(1, game.seed);
  game.camera.x = game.world.depot.x - W / 2;
  game.camera.y = game.world.depot.y - Hh / 2;
}
// A handle for automated playtests (and curious players in their console).
window.__farLedger = game;
requestAnimationFrame(frame);
