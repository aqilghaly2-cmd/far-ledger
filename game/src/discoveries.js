// discoveries.js — the survey itself: hold the beam on a site and the ship
// writes it into the ledger. This file owns the catalogue (what was found,
// what it paid, the words that describe it) and the running log the player
// reads on the right of the screen. Discoveries pay data, sometimes fuel,
// and once in a while something stranger — a scoop, a song, a warning — that
// changes how the rest of the run is flown.

import { REWARDS } from './config.js';
import { discoveryLine } from './names.js';
import { dist } from './random.js';

export class Ledger {
  constructor() {
    this.entries = [];   // {title, body, data, time} newest last
    this.log = [];       // short lines for the on-screen log, newest first
    this.planetsFound = 0;
    this.anomaliesFound = 0;
    this.dataEarned = 0;
  }

  get found() {
    return this.planetsFound + this.anomaliesFound;
  }

  addLog(line) {
    this.log.unshift(line);
    if (this.log.length > 10) this.log.pop();
  }

  // Money that arrives without a survey — a contract honoured — is still
  // written down where the pilot can read it. The ContractBoard keeps its
  // own tally of what it paid; the run's score adds the two together.
  notePayment(line) {
    this.addLog(line);
  }

  // Prices a site: the deeper into the sector, the richer the find, and each
  // new sector pays a little more for everything.
  priceFor(site, sectorNumber) {
    const base = site.kind === 'planet' ? REWARDS.planetDataBase : REWARDS.anomalyDataBase;
    const depthPay = Math.round(site.depth * REWARDS.distanceBonus * 10) / 10;
    return Math.round((base + depthPay * 4) * (1 + (sectorNumber - 1) * 0.25));
  }

  record(site, rng, sectorNumber) {
    const data = this.priceFor(site, sectorNumber);
    let title;
    let body;
    let bonus = null;
    if (site.kind === 'planet') {
      this.planetsFound++;
      title = `${site.name} — ${site.worldKind.label}`;
      body = site.worldKind.note;
      // Some worlds give back more than data.
      const roll = rng.next();
      if (roll < 0.22) bonus = { type: 'fuel', amount: 18, text: 'Helium seeps in the polar ice — siphoned +18 fuel.' };
      else if (roll < 0.3) bonus = { type: 'hull', amount: 12, text: 'Orbital tugs patch the hull for free. +12 hull.' };
      else if (roll < 0.38) bonus = { type: 'data', amount: 25, text: 'A prospector’s cache rides in its rings, sealed and saleable. +25 data.' };
    } else {
      this.anomaliesFound++;
      title = site.anomalyKind.label;
      body = discoveryLine(rng, site.anomalyKind);
      const roll = rng.next();
      if (roll < 0.2) bonus = { type: 'fuel', amount: 12, text: 'The find bleeds usable helium. +12 fuel.' };
      else if (roll < 0.27) bonus = { type: 'data', amount: 30, text: 'Its pattern decodes to pure, saleable mathematics. +30 data.' };
    }
    if (bonus && bonus.type === 'data') this.dataEarned += bonus.amount;
    this.dataEarned += data;
    const entry = { title, body, data: data + (bonus && bonus.type === 'data' ? bonus.amount : 0), bonus };
    this.entries.push(entry);
    this.addLog(`◆ ${title}  +${entry.data} data`);
    if (bonus) this.addLog(`  ${bonus.text}`);
    return entry;
  }
}

// The hold-to-survey interaction: park inside a site's survey ring, hold the
// key, and keep the ship steady while the ring fills.
export class SurveyBeam {
  constructor() {
    this.target = null;
    this.progress = 0; // 0..1
    this.tickAcc = 0;
  }

  // Returns 'done' on the frame the survey completes, 'active' while it
  // builds, and null when no survey is running.
  update(dt, ship, site, holding, secondsNeeded, sound) {
    if (!site || !holding) {
      this.target = null;
      this.progress = 0;
      return null;
    }
    if (this.target !== site) {
      this.target = site;
      this.progress = 0;
    }
    this.progress += dt / secondsNeeded;
    this.tickAcc += dt;
    if (this.tickAcc > 0.24) {
      this.tickAcc = 0;
      sound.surveyTick(this.progress);
    }
    if (this.progress >= 1) {
      this.target = null;
      this.progress = 0;
      return 'done';
    }
    return 'active';
  }

  siteInRange(ship, sites) {
    let best = null;
    let bestDist = Infinity;
    for (const site of sites) {
      if (site.surveyed) continue;
      const d = dist(ship.x, ship.y, site.x, site.y);
      if (d < site.radius + 66 && d < bestDist) {
        best = site;
        bestDist = d;
      }
    }
    return best;
  }
}
