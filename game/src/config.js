// config.js — every tunable number of Far Ledger in one place, so the feel of
// the game (thrust, drain, scan time, rewards) can be balanced from here alone.

export const WORLD = {
  size: 6800,              // the sector is a square this many units across
  planetCount: 10,         // major charted sites the charter asks for
  anomalyCount: 18,        // hidden sites only a scanner ping (or luck) reveals
  fuelPodCount: 30,        // drifting helium pods that top the tank up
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
  fuelDrain: 1.9,          // fuel per second while thrusting
  boostDrain: 5.0,         // fuel per second while boosting
  surveyRangePad: 66,      // how far past a site's edge the survey beam reaches
  surveySeconds: 2.1,      // hold-to-survey time for a planet
  anomalySurveySeconds: 1.4,
  collisionSafeSpeed: 120, // impacts below this speed only scrape paint
};

export const SCANNER = {
  baseRadius: 620,         // how far a ping reaches before upgrades
  expandSpeed: 900,        // units per second the ping ring travels
  cooldown: 1.4,           // seconds between pings
  revealHold: 12,          // seconds a pinged anomaly stays lit on the map
};

export const REWARDS = {
  planetDataBase: 46,      // data for a planet, scaled by distance from the depot
  anomalyDataBase: 66,
  distanceBonus: 30,       // extra data per 1000 units of depth into the sector
  podFuel: 18,             // fuel in one helium pod
  charterBonus: 360,       // data paid when the charter completes
  discoveryScore: 15,      // score per catalogue entry at the run summary
};

export const DEPOT = {
  fuelPrice: 2,            // data charged per unit of fuel
  hullPrice: 3,            // data charged per unit of hull repaired
  tankUpgradePrice: 105,   // +40 max fuel
  arrayUpgradePrice: 95,   // +45% scanner radius
  scoopUpgradePrice: 80,   // pods give +8 extra fuel
};

// The Guild's posted work: three contracts a sector, each paying in data and
// each bending the route a pilot flies — toward a kind of world, out to the
// rim, or back through the pod fields. Rewards scale with sector depth like
// site prices do.
export const CONTRACTS = {
  postedPerSector: 3,
  rimDepth: 0.85,          // a find counts as a rim find past this depth
  worldKindReward: 100,    // write one world of a named kind into the ledger
  anomalyKindReward: 130,  // find one named anomaly
  anomalyCountReward: 120, // write any three anomalies
  rimReward: 150,          // two finds past the rim
  podReward: 80,           // siphon four helium pods
  anomalyCountNeed: 3,
  rimNeed: 2,
  podNeed: 4,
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
