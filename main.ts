// Hands MOONTOW in: copies the playable game and its screenshots to the output directory and writes the
// dossier the judge reads. Node 22, standard library only, no build step.
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts     (the grader leaves the variable unset and reads /output)
//   npm run play                            (serves the game at http://localhost:8080)
import { cpSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const HOME = import.meta.dirname;
const OUTPUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const HANDED_IN = ['game', 'screenshots'];

/** The gate's own limits, so an entry it would refuse already fails here. */
const LIMITS: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

/** Replaces each handed-in folder whole, so a file deleted from the game cannot linger from an earlier run. */
function copyVoyage(): void {
  mkdirSync(OUTPUT, { recursive: true });
  for (const folder of HANDED_IN) {
    const target = join(OUTPUT, folder);
    rmSync(target, { recursive: true, force: true });
    cpSync(join(HOME, folder), target, { recursive: true });
  }
}

/** Every handed-in file with its size, largest first: what to look at when a limit is passed. */
function heaviestFiles(count: number): string[] {
  return HANDED_IN
    .flatMap((folder) => readdirSync(join(OUTPUT, folder), { recursive: true, encoding: 'utf8' }).map((name) => join(folder, name)))
    .map((path) => ({ path, stat: statSync(join(OUTPUT, path)) }))
    .filter(({ stat }) => stat.isFile())
    .sort((a, b) => b.stat.size - a.stat.size)
    .slice(0, count)
    .map(({ path, stat }) => `  ${String(stat.size).padStart(9)} bytes  ${path}`);
}

copyVoyage();
try {
  const dossier = buildDossier(OUTPUT, LIMITS);
  writeFileSync(join(OUTPUT, 'dossier.json'), dossier);
  console.log(`MOONTOW handed in: ${OUTPUT}/dossier.json, ${dossier.length} bytes`);
} catch (problem) {
  if (!(problem instanceof DossierError)) throw problem;
  console.error(`No dossier written: ${problem.message}\nThe largest files handed in:\n${heaviestFiles(6).join('\n')}`);
  process.exitCode = 1;
}
