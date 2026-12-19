// main.ts — hands Lumen Vale Courier in: copies game/ and screenshots/ beside
// this file into the output directory and writes dossier.json there with the
// kit library. In the grader the output is /output; locally MAKEFUN_OUTPUT_DIR
// stands in for it:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps this bounty grades under: dossier text, screenshot count/size,
// and the game tree's file/byte/path limits.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  mkdirSync(out, { recursive: true });
  for (const part of ['game', 'screenshots']) {
    rmSync(join(out, part), { recursive: true, force: true });
    cpSync(join(here, part), join(out, part), { recursive: true });
  }
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Lumen Vale Courier handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${out}`);
}

handIn();
