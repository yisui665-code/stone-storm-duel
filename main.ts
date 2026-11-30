import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_ROOT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

function readPngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
    return null;
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function verifyScreenshotBounds(shotsDir: string): void {
  if (!existsSync(shotsDir)) return;
  for (const name of readdirSync(shotsDir).sort()) {
    if (name.startsWith('.')) continue;
    const fullPath = join(shotsDir, name);
    const buf = readFileSync(fullPath);
    const dims = readPngDimensions(buf);
    if (dims) {
      const longSide = Math.max(dims.width, dims.height);
      const shortSide = Math.min(dims.width, dims.height);
      if (longSide > 1280 || shortSide < 480) {
        throw new Error(`Screenshot ${name} (${dims.width}x${dims.height}) violates RULES.txt bounds (long <= 1280, short >= 480).`);
      }
    }
  }
}

function ensureWorldReadable(targetPath: string): void {
  const stats = statSync(targetPath);
  if (stats.isDirectory()) {
    chmodSync(targetPath, 0o755);
    for (const entry of readdirSync(targetPath)) {
      ensureWorldReadable(join(targetPath, entry));
    }
  } else if (stats.isFile()) {
    chmodSync(targetPath, 0o644);
  }
}

function stageSubmissionOutput(): void {
  const srcGameDir = join(REPO_ROOT, 'game');
  const srcShotsDir = join(REPO_ROOT, 'screenshots');
  const destGameDir = join(OUTPUT_ROOT, 'game');
  const destShotsDir = join(OUTPUT_ROOT, 'screenshots');

  mkdirSync(OUTPUT_ROOT, { recursive: true, mode: 0o755 });
  cpSync(srcGameDir, destGameDir, { recursive: true });
  mkdirSync(destShotsDir, { recursive: true, mode: 0o755 });

  if (existsSync(srcShotsDir)) {
    cpSync(srcShotsDir, destShotsDir, { recursive: true });
    verifyScreenshotBounds(destShotsDir);
  }

  const dossierPayload = buildDossier(OUTPUT_ROOT, SCORER_CAPS);
  writeFileSync(join(OUTPUT_ROOT, 'dossier.json'), dossierPayload, { mode: 0o644 });
  // The output root itself is a mount point owned by someone else in the
    // grader sandbox, so chmodding it fails with EPERM: fix up only its contents.
    for (const entry of readdirSync(OUTPUT_ROOT)) {
    ensureWorldReadable(join(OUTPUT_ROOT, entry));
    }      
}

try {
  stageSubmissionOutput();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`[Stone & Storm Dossier Refusal] ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
