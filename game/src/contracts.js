// contracts.js — the Guild's posted work. Every sector the Guild pins three
// contracts to the board: odd jobs that pay in data and, more importantly,
// bend the route a pilot flies — out to the rim for the deep finds, back
// through the pod fields, or hunting one named kind of world or wonder.
// A discovery is no longer just a line in the ledger; it is also progress
// on work someone is waiting for. Contracts are posted from the sector's
// own seed, so the same sector always offers the same work.

import { CONTRACTS } from './config.js';
import { PLANET_KINDS, ANOMALY_KINDS } from './names.js';

// The five kinds of work the Guild posts. Each builder names its target
// from the sector's dice: a kind of world to write up, a wonder to find,
// a count of finds, the rim, the pod fields.
const CONTRACT_BUILDERS = [
  (rng, scale) => {
    const kind = rng.pick(PLANET_KINDS);
    return {
      type: 'world-kind', targetId: kind.id, need: 1,
      title: `Write one ${kind.label}`,
      reward: Math.round(CONTRACTS.worldKindReward * scale / 5) * 5,
    };
  },
  (rng, scale) => {
    const kind = rng.pick(ANOMALY_KINDS);
    return {
      type: 'anomaly-kind', targetId: kind.id, need: 1,
      title: `Find the ${kind.label}`,
      reward: Math.round(CONTRACTS.anomalyKindReward * scale / 5) * 5,
    };
  },
  (rng, scale) => ({
    type: 'anomalies', targetId: null, need: CONTRACTS.anomalyCountNeed,
    title: `Write ${CONTRACTS.anomalyCountNeed} anomalies`,
    reward: Math.round(CONTRACTS.anomalyCountReward * scale / 5) * 5,
  }),
  (rng, scale) => ({
    type: 'rim', targetId: null, need: CONTRACTS.rimNeed,
    title: `${CONTRACTS.rimNeed === 2 ? 'Two' : CONTRACTS.rimNeed} finds past the rim`,
    reward: Math.round(CONTRACTS.rimReward * scale / 5) * 5,
  }),
  (rng, scale) => ({
    type: 'pods', targetId: null, need: CONTRACTS.podNeed,
    title: `Siphon ${CONTRACTS.podNeed} helium pods`,
    reward: Math.round(CONTRACTS.podReward * scale / 5) * 5,
  }),
];

// Does this surveyed site count toward this contract?
function siteCounts(contract, site) {
  switch (contract.type) {
    case 'world-kind': return site.kind === 'planet' && site.worldKind.id === contract.targetId;
    case 'anomaly-kind': return site.kind === 'anomaly' && site.anomalyKind.id === contract.targetId;
    case 'anomalies': return site.kind === 'anomaly';
    case 'rim': return site.depth >= CONTRACTS.rimDepth;
    default: return false;
  }
}

export class ContractBoard {
  constructor() {
    this.posted = [];      // the sector's contracts: {…, progress, done}
    this.honoured = 0;     // contracts met across the whole run
    this.dataEarned = 0;   // data the Guild has paid out on contracts
  }

  // Pin a fresh board for a sector: three different kinds of work, priced
  // deeper the deeper the sector, all drawn from the sector's own seed.
  post(rng, sectorNumber) {
    const scale = 1 + (sectorNumber - 1) * 0.25;
    const builders = [...CONTRACT_BUILDERS];
    this.posted = [];
    for (let i = 0; i < CONTRACTS.postedPerSector && builders.length > 0; i++) {
      const at = rng.int(0, builders.length - 1);
      const built = builders.splice(at, 1)[0](rng, scale);
      this.posted.push({ ...built, progress: 0, done: false });
    }
    return this.posted;
  }

  // Advance every open contract a surveyed site counts toward. Returns the
  // contracts this find completed, so the caller can pay and write them up.
  advanceOnDiscovery(site) {
    const met = [];
    for (const contract of this.posted) {
      if (contract.done || !siteCounts(contract, site)) continue;
      contract.progress++;
      if (contract.progress >= contract.need) this.honour(contract, met);
    }
    return met;
  }

  // Pods are work too: the Guild counts every siphoned canister.
  advanceOnPod() {
    const met = [];
    for (const contract of this.posted) {
      if (contract.done || contract.type !== 'pods') continue;
      contract.progress++;
      if (contract.progress >= contract.need) this.honour(contract, met);
    }
    return met;
  }

  honour(contract, met) {
    contract.done = true;
    this.honoured++;
    this.dataEarned += contract.reward;
    met.push(contract);
  }
}
