// Starfall Harvest — the hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library — then it verifies
// its own output before it reports success, so a broken entry fails loudly
// here instead of quietly at the gate.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const SLUG = 'best-arcade-game-20261201-2000';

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
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}

// ---- verification: this program checks its own output, then says so ----
//
// Every failure below is a hard error (exit 1) with the file and the rule
// it breaks, so a bad screenshot or a stray network reference never slips
// through to the gate unnoticed.

function fail(problems: string[]): never {
  for (const problem of problems) console.error(`main.ts: VERIFY FAILED: ${problem}`);
  process.exit(1);
}

/** Width and height of a PNG or JPEG, read from its header bytes. */
function imageSize(path: string): { width: number; height: number; kind: string } | null {
  const bytes = readFileSync(path);
  if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), kind: 'PNG' };
  }
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    // Walk JPEG markers until a start-of-frame block gives the dimensions.
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) break;
      const marker = bytes[offset + 1];
      const length = bytes.readUInt16BE(offset + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: bytes.readUInt16BE(offset + 7), height: bytes.readUInt16BE(offset + 5), kind: 'JPEG' };
      }
      offset += 2 + length;
    }
  }
  return null;
}

/** Every source file under game/, relative paths, depth-first. */
function gameFiles(dir: string, rel = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(dir, rel), { withFileTypes: true })) {
    const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
    if (entry.isDirectory()) found.push(...gameFiles(dir, path));
    else if (entry.isFile()) found.push(path);
  }
  return found.sort();
}

function verifyOutput(): string[] {
  const problems: string[] = [];
  const gameDir = join(out, 'game');
  const shotsDir = join(out, 'screenshots');
  const dossierPath = join(out, 'dossier.json');

  // The dossier itself: present, parseable, within its cap, and naming the game.
  if (!existsSync(dossierPath)) problems.push('dossier.json is missing');
  else {
    const dossier = readFileSync(dossierPath, 'utf8');
    if (dossier.length > 1.5 * 1024 * 1024) problems.push(`dossier.json is ${dossier.length} bytes (max 1.5 MiB)`);
    if (!dossier.includes('game/index.html')) problems.push('dossier.json does not mention game/index.html');
    try {
      JSON.parse(dossier);
    } catch {
      problems.push('dossier.json is not valid JSON');
    }
  }

  // The game: an entry page, only plain files, and no outside reference —
  // every script, image, sound and font the page loads must live under game/.
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing');
  const files = existsSync(gameDir) ? gameFiles(gameDir) : [];
  if (files.length === 0) problems.push('game/ holds no files');
  const outside = /https?:\/\/|src\s*=\s*["']\/\//i;
  for (const file of files) {
    if (!/\.(html|js|mjs|css|json)$/.test(file)) continue;
    const text = readFileSync(join(gameDir, file), 'utf8');
    if (outside.test(text)) problems.push(`${file} references a URL outside game/`);
    if (file.endsWith('index.html') && !text.includes('<canvas')) problems.push('game/index.html has no canvas element');
  }
  if (!files.some((f) => f === 'src/main.js')) problems.push('game/src/main.js is missing');
  if (!files.some((f) => f === 'src/world.js')) problems.push('game/src/world.js is missing');
  // A game source file that is empty ships nothing: every text file must
  // hold at least one line of code.
  for (const file of files) {
    if (/\.(html|js|mjs|css)$/.test(file) && statSync(join(gameDir, file)).size === 0) {
      problems.push(`${file} is empty`);
    }
  }

  // The screenshots: 3 or 4 real renders, each a PNG or JPEG inside the caps,
  // long side at most 1280 px and short side at least 480 px.
  if (!existsSync(shotsDir)) problems.push('screenshots/ is missing');
  else {
    const shots = readdirSync(shotsDir)
      .filter((name) => !name.startsWith('.') && statSync(join(shotsDir, name)).isFile())
      .sort();
    if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
    // Four copies of one frame are not four screenshots: every image must
    // differ from every other, compared by content hash.
    const seen = new Map<string, string>();
    for (const name of shots) {
      const hash = createHash('sha256').update(readFileSync(join(shotsDir, name))).digest('hex');
      if (seen.has(hash)) problems.push(`screenshots/${name} is byte-identical to screenshots/${seen.get(hash)}`);
      else seen.set(hash, name);
    }
    for (const name of shots) {
      const path = join(shotsDir, name);
      const bytes = statSync(path).size;
      if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 256 KiB)`);
      const size = imageSize(path);
      if (size === null) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      else {
        const long = Math.max(size.width, size.height);
        const short = Math.min(size.width, size.height);
        if (long > 1280) problems.push(`screenshots/${name} is ${size.width}x${size.height} (long side max 1280)`);
        if (short < 480) problems.push(`screenshots/${name} is ${size.width}x${size.height} (short side min 480)`);
      }
    }
  }
  return problems;
}

const problems = verifyOutput();
if (problems.length > 0) fail(problems);

const dossierBytes = statSync(join(out, 'dossier.json')).size;
const gameBytes = gameFiles(join(out, 'game')).reduce((sum, f) => sum + statSync(join(out, 'game', f)).size, 0);
const shotNames = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
console.log(`main.ts: verified ${SLUG}: game/ ${gameFiles(join(out, 'game')).length} files, ${gameBytes} bytes; screenshots ${shotNames.join(', ')}; dossier.json ${dossierBytes} bytes.`);
