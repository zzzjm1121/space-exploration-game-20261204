// Kestrel Survey — the entry program (Node 22, standard library only).
// It hands the game in: copies game/ and screenshots/ from beside this file
// to /output and writes /output/dossier.json with the vendored make.fun
// library, the summary the judge reads.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, INDEX_HTML_MAX_BYTES, buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of listProblems(out, caps)) console.error(`  ${line}`);
  process.exitCode = 1;
}

/**
 * Every problem buildDossier could be refusing on, one line each, found by
 * walking the output tree ourselves: counts and sizes over the caps, a
 * missing or oversized index.html, a screenshot that is not a PNG or JPEG
 * or is over its size cap, a symlink where a plain file belongs.
 */
function listProblems(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string, rel: string): void => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      entries += 1;
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const child = join(path, entry.name);
      const st = lstatSync(child);
      if (!st.isFile() && !st.isDirectory()) {
        found.push(`dossier: game/${childRel} is a symbolic link or special file`);
      } else if (st.isDirectory()) {
        walk(child, childRel);
      } else {
        bytes += st.size;
        if (Buffer.byteLength(childRel) > (caps.game_path_max_bytes ?? 1000)) {
          found.push(`dossier cap: game/${childRel} is over 1000 bytes as a path`);
        }
      }
    }
  };
  try {
    walk(gameDir, '');
  } catch {
    found.push('dossier: game/ is missing or not a directory');
  }
  if (entries > (caps.game_max_files ?? 993)) found.push(`dossier cap: game/ has ${entries} files and directories (max 993)`);
  if (bytes > (caps.game_max_bytes ?? 50331648)) found.push(`dossier cap: game/ files come to ${bytes} bytes (max 50331648)`);
  const indexPath = join(gameDir, 'index.html');
  try {
    const size = lstatSync(indexPath).size;
    if (size > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${size} bytes (max ${INDEX_HTML_MAX_BYTES})`);
  } catch {
    found.push('dossier: game/index.html is missing');
  }
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${shots.length} files (max ${maxShots})`);
    for (const name of shots) {
      const shotPath = join(shotsDir, name);
      const size = lstatSync(shotPath).size;
      if (size > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${size} bytes (max ${maxShotBytes})`);
      const head = readFileSync(shotPath).subarray(0, 8);
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory');
  }
  return found;
}
