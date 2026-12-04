// Far Ledger — the hand-in program.
//
// The game itself is the static site in game/ (plain files, no build step,
// no network). This program's whole job is to hand it in the way make.fun
// expects: copy game/ and screenshots/ into the output directory and write
// dossier.json there with the vendored buildDossier, so the sealed scorer
// can rebuild the same dossier from the same files and compare.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, openSync, closeSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty, from the kit's gate description: the
// dossier text is capped at 160 KiB, screenshots at 4 files of 256 KiB,
// game/ at 993 entries and 48 MiB, and no path under game/ over 1,000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('main.ts: dossier.json written to', out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; walk the tree myself and print
  // every refusal I can find, so a local run names all of them at once.
  console.error('main.ts: no dossier.json written. Refusals:');
  for (const line of findRefusals(out, caps)) console.error(' ', line);
  console.error(' ', `(buildDossier stopped at: ${err.message})`);
  process.exitCode = 1;
}

// A plain-language sweep of the same caps buildDossier enforces: game/
// entry and byte totals, the index.html size, and each screenshot's size
// and PNG/JPEG signature. Enough to fix a refused entry before submitting.
function findRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  let indexBytes = -1;
  const walk = (path: string, rel: string): void => {
    for (const e of readdirSync(path, { withFileTypes: true })) {
      const childRel = rel === '' ? e.name : `${rel}/${e.name}`;
      entries++;
      if (Buffer.byteLength(childRel) > (caps.game_path_max_bytes ?? 1000)) {
        found.push(`game/${childRel}: path over ${caps.game_path_max_bytes} bytes`);
      }
      const child = join(path, e.name);
      if (e.isDirectory()) walk(child, childRel);
      else if (e.isFile()) {
        const size = lstatSync(child).size;
        bytes += size;
        if (childRel === 'index.html') indexBytes = size;
      } else {
        found.push(`game/${childRel}: not a plain file or directory`);
      }
    }
  };
  if (existsSync(gameDir)) walk(gameDir, '');
  else found.push('game/ is missing');
  if (entries > (caps.game_max_files ?? 993)) found.push(`game/ has ${entries} entries (max ${caps.game_max_files})`);
  if (bytes > (caps.game_max_bytes ?? 50331648)) found.push(`game/ totals ${bytes} bytes (max ${caps.game_max_bytes})`);
  if (indexBytes < 0) found.push('game/index.html is missing');
  else if (indexBytes > 1048576) found.push(`game/index.html is ${indexBytes} bytes (max 1 MiB)`);

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length === 0) found.push('screenshots/ holds no image');
    if (shots.length > (caps.screenshots?.max ?? 4)) found.push(`screenshots/ has ${shots.length} files (max ${caps.screenshots?.max})`);
    const pngHead = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      const size = lstatSync(path).size;
      if (size > (caps.screenshots?.max_bytes ?? 262144)) found.push(`screenshots/${name} is ${size} bytes (max ${caps.screenshots?.max_bytes})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!head.equals(pngHead) && !isJpeg) found.push(`screenshots/${name} is neither PNG nor JPEG`);
    }
  }
  return found;
}
