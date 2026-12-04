// config.js — every tunable number of Far Ledger in one place, so the feel of
// the game (thrust, drain, scan time, rewards) can be balanced from here alone.

export const WORLD = {
  size: 6800,              // the sector is a square this many units across
  planetCount: 9,          // major charted sites the charter asks for
  anomalyCount: 15,        // hidden sites only a scanner ping (or luck) reveals
  fuelPodCount: 26,        // drifting helium pods that top the tank up
  beltCount: 3,            // asteroid belts, denser in deeper sectors
  charterPlanets: 6,       // planets to catalogue before the sector is charted
  charterAnomalies: 5,     // anomalies to catalogue before the sector is charted
};

export const SHIP = {
  radius: 13,
  thrustAccel: 235,        // units per second squared under main thrust
  boostMultiplier: 1.85,   // shift multiplies thrust (and drain)
  turnRate: 3.4,           // radians per second when steering with A / D
  maxSpeed: 430,
  brakeAccel: 190,
  fuelMax: 100,
  hullMax: 100,
  fuelDrain: 2.1,          // fuel per second while thrusting
  boostDrain: 5.4,         // fuel per second while boosting
  surveyRangePad: 66,      // how far past a site's edge the survey beam reaches
  surveySeconds: 2.4,      // hold-to-survey time for a planet
  anomalySurveySeconds: 1.6,
  collisionSafeSpeed: 120, // impacts below this speed only scrape paint
};

export const SCANNER = {
  baseRadius: 560,         // how far a ping reaches before upgrades
  expandSpeed: 900,        // units per second the ping ring travels
  cooldown: 1.6,           // seconds between pings
  revealHold: 9,           // seconds a pinged anomaly stays lit on the map
};

export const REWARDS = {
  planetDataBase: 40,      // data for a planet, scaled by distance from the depot
  anomalyDataBase: 55,
  distanceBonus: 26,       // extra data per 1000 units of depth into the sector
  podFuel: 16,             // fuel in one helium pod
  charterBonus: 300,       // data paid when the charter completes
  discoveryScore: 15,      // score per catalogue entry at the run summary
};

export const DEPOT = {
  fuelPrice: 2,            // data charged per unit of fuel
  hullPrice: 3,            // data charged per unit of hull repaired
  tankUpgradePrice: 120,   // +40 max fuel
  arrayUpgradePrice: 110,  // +45% scanner radius
  scoopUpgradePrice: 90,   // pods give +8 extra fuel
};

export const PALETTES = {
  spaceTop: '#050914',
  spaceBottom: '#0a1230',
  ink: '#dceaff',
  dim: '#7f93b8',
  accent: '#ffd166',
  good: '#6ef2a5',
  bad: '#ff6b7a',
  fuel: '#ffb347',
  data: '#6ee7ff',
};
