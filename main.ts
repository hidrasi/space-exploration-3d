// Nusantara Bintang — Penjelajah Antariksa (Node 22+, standard library only).
// Hands the game in: copies game/ and screenshots/ beside this file to
// /output and writes /output/dossier.json with buildDossier from the kit's
// vendored library, exactly as the grader rebuilds it. Before copying, it
// validates the screenshots the way the gate does (3-4 images, each at most
// 256 KiB, a whole PNG or JPEG), so a bad shot fails here, not at grading.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function validateScreenshots(dir: string): string[] {
  const problems: string[] = [];
  if (!existsSync(dir)) return ['screenshots/ is missing'];
  const files = readdirSync(dir).filter((f) => !f.startsWith('.')).sort();
  if (files.length < 3 || files.length > 4) {
    problems.push(`screenshots/ holds ${files.length} images (the gate wants 3 or 4)`);
  }
  for (const f of files) {
    const path = join(dir, f);
    const size = statSync(path).size;
    if (size > caps.screenshots!.max_bytes) {
      problems.push(`screenshots/${f} is ${size} bytes (max ${caps.screenshots!.max_bytes})`);
    }
    const data = readFileSync(path);
    const head = data.subarray(0, 8);
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) problems.push(`screenshots/${f} is neither PNG nor JPEG`);
    // Dimensions, read from the image header the way the gate reads them:
    // long side at most 1280 px, short side at least 480 px.
    let w = 0, h = 0;
    if (isPng && data.length > 24) { w = data.readUInt32BE(16); h = data.readUInt32BE(20); }
    if (isJpeg) {
      let i = 2;
      while (i + 9 < data.length) {
        if (data[i] !== 0xff) break;
        const marker = data[i + 1]!;
        const len = data.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          h = data.readUInt16BE(i + 5); w = data.readUInt16BE(i + 7);
          break;
        }
        i += 2 + len;
      }
    }
    if (w && h) {
      if (Math.max(w, h) > 1280) problems.push(`screenshots/${f} is ${w}x${h} (long side max 1280)`);
      if (Math.min(w, h) < 480) problems.push(`screenshots/${f} is ${w}x${h} (short side min 480)`);
    } else if (isPng || isJpeg) {
      problems.push(`screenshots/${f} has no readable dimensions`);
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(f)) {
      problems.push(`screenshots/${f} has a name the gate refuses`);
    }
  }
  return problems;
}

const problems = validateScreenshots(join(here, 'screenshots'));
if (problems.length) {
  for (const p of problems) console.error(p);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message}`);
  process.exitCode = 1;
}
