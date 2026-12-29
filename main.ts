// Coral Curling — Tropical Ice Championship.
// A complete top-down curling game: aim, weight, curl, sweeping, takeouts,
// guards, hammer, four ends against an AI skip — all offline, no assets.
// Coral Curling — make.fun entry program (Node 22, standard library only).
// Hands in the static game under game/ plus screenshots/, and writes
// dossier.json with the vendored make.fun library so the judge's copy
// matches byte for byte. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output; with neither set, output falls back to a fresh folder
// under the OS temp dir (always writable, even with cwd "/").

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? join(tmpdir(), 'coral-curling-output');

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: 4 screenshots max at 256 KiB each, game tree bounded
// so /output stays inside the grader's 1000-entry / 64 MiB envelope.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Coral Curling handed in: game/ + screenshots/ + dossier.json -> ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
