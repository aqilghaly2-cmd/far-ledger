// names.js — procedural names and the discovery catalogue's voice. Every
// planet, anomaly and find in Far Ledger is named from these syllables and
// described from these field-note fragments, so no two sectors read alike and
// nothing borrows a name from anyone else's game.

const ONSETS = ['Vess', 'Ka', 'Mor', 'Thren', 'Olu', 'Sar', 'Ith', 'Bru', 'Kessa', 'Or', 'Vel', 'An', 'Ru', 'Sel', 'Tor', 'Mira', 'Os', 'Fen', 'Gal', 'Hu'];
const CORES = ['mar', 'und', 'ilo', 'ath', 'essa', 'or', 'une', 'ik', 'ara', 'oth', 'emi', 'ul'];
const ENDINGS = ['a', 'is', 'on', 'eth', 'ur', 'ia', 'os', 'e', 'an', 'il'];

export function planetName(rng) {
  return rng.pick(ONSETS) + rng.pick(CORES) + rng.pick(ENDINGS);
}

export function beltName(rng) {
  return `the ${rng.pick(['Broken', 'Pale', 'Howling', 'Patient', 'Widow', 'Amber'])} ${rng.pick(['Teeth', 'Stair', 'Shallows', 'Crown', 'Drift', 'Veil'])}`;
}

// The kinds of world the survey can find, each with its own palette and voice.
export const PLANET_KINDS = [
  { id: 'ember', label: 'Ember world', colors: ['#ff9a5c', '#c33d1d', '#5c1503'], note: 'Rivers of cooling slag stitch its night side.' },
  { id: 'ice', label: 'Ice world', colors: ['#cfeaff', '#6fb3e8', '#274b73'], note: 'Its glaciers ring like bells in the survey sweep.' },
  { id: 'jungle', label: 'Jungle world', colors: ['#8fe388', '#2e8b57', '#0d3b26'], note: 'Canopy seas breathe mist up to the cloud line.' },
  { id: 'ocean', label: 'Ocean world', colors: ['#7fe3ff', '#1d7fd1', '#0a2d5c'], note: 'One sea, no shores; the storms write spirals on it.' },
  { id: 'crystal', label: 'Crystal world', colors: ['#f3c8ff', '#9a5cff', '#2c1152'], note: 'Salt spires hum a half-tone below middle C.' },
  { id: 'barren', label: 'Barren world', colors: ['#e8d9b0', '#a98f5f', '#4a3a20'], note: 'Dust dunes keep the shape of a wind long gone.' },
  { id: 'verdant', label: 'Garden world', colors: ['#ffe98a', '#57b24a', '#173d16'], note: 'Pollen drifts so thick the sunrise looks gilded.' },
  { id: 'storm', label: 'Storm world', colors: ['#ffd2a1', '#e07b39', '#571f04'], note: 'A single hurricane, older than the charts, still turning.' },
  { id: 'tidal', label: 'Tidal world', colors: ['#a8f0e0', '#2a9d8f', '#0b3d3a'], note: 'Two moons haul its seas into mountains, twice a day.' },
  { id: 'ashen', label: 'Ash world', colors: ['#e3ddf2', '#8d86a8', '#332e4a'], note: 'Grey snow falls upward here, out of warm vents.' },
];

// Hidden sites. Each has a discovery the crew writes into the ledger.
export const ANOMALY_KINDS = [
  { id: 'derelict', label: 'Derelict beacon', glyph: 'beacon', lines: ['Its distress call loops every 41 seconds, patient as scripture.', 'The beacon predates the Guild. Its log is one word: WAIT.'] },
  { id: 'bloom', label: 'Glassbloom reef', glyph: 'bloom', lines: ['Petals of grown glass open toward the ship, curious.', 'The reef sings when the scanner passes. The crew hums back.'] },
  { id: 'choir', label: 'Choir stones', glyph: 'stones', lines: ['Nine stones, tuned. Fly between them and they chord.', 'Someone arranged these. Someone with centuries to spare.'] },
  { id: 'moth', label: 'Ember moth swarm', glyph: 'moths', lines: ['A thousand wings carry furnace-light from star to star.', 'The swarm parts around the hull like water around a stone.'] },
  { id: 'well', label: 'Gravity well', glyph: 'well', lines: ['A knot in the dark, drinking light and giving back time.', 'Clocks aboard ran four seconds slow inside its reach.'] },
  { id: 'garden', label: 'Zero-g garden', glyph: 'garden', lines: ['Seed pods, still green, drifting since before the charts.', 'One pod opens in the cargo light. Something in it stretches.'] },
  { id: 'ruin', label: 'Listening ruin', glyph: 'ruin', lines: ['A station that only listens. It has heard everything.', 'Its dishes turn, slowly, to face the ship. Then away.'] },
  { id: 'comet', label: 'Rogue comet', glyph: 'comet', lines: ['Ice older than the sector, carrying a frozen sea inside.', 'The tail spells nothing. The crew reads it anyway.'] },
  { id: 'ark', label: 'Sunken ark', glyph: 'ark', lines: ['A colony hull, sunk in the dark with its lights still warm.', 'Manifest intact: four hundred sleepers, none of them expected.'] },
  { id: 'monolith', label: 'Whispering monolith', glyph: 'monolith', lines: ['A black slab that repeats the ship’s own hail, one word late.', 'It is taller than the charts allow. The charts apologise.'] },
];

export function discoveryLine(rng, kind) {
  return rng.pick(kind.lines);
}

// Short ledger entries for small finds between the big sites.
export const SMALL_FINDS = [
  'Charted a shepherd moon, unnamed and unbothered.',
  'Logged a radio whisper on the Guild band. Source: everywhere.',
  'Skimmed helium frost off a cold rock. Tank thanks us.',
  'Found scratch-marks on an asteroid, in a neat spiral.',
  'A dead satellite saluted with one solar wing. Noted.',
  'Counted a ring of cold coals where a campfire should not be.',
  'A comet’s tail brushed the hull and left frost flowers. Kept one.',
  'Heard the sector hum change key as we crossed the rim road.',
];
