// Stadium Apex submission entrypoint for Node 22 (standard library only).
// Copies static game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output)
// and deterministically writes dossier.json via the unchanged kit helper.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDirectoryClean(sourceDir: string, destDir: string): void {
  if (existsSync(destDir)) {
    rmSync(destDir, { recursive: true, force: true });
  }
  mkdirSync(destDir, { recursive: true });
  cpSync(sourceDir, destDir, { recursive: true, dereference: false });
}

function runSubmissionPackager(): void {
  const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)));
  const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  const gameSource = join(repoRoot, 'game');
  const shotsSource = join(repoRoot, 'screenshots');

  if (!existsSync(gameSource)) {
    console.error(`Missing game directory at ${gameSource}`);
    process.exitCode = 1;
    return;
  }

  mkdirSync(outputDir, { recursive: true });
  copyDirectoryClean(gameSource, join(outputDir, 'game'));

  const shotsDest = join(outputDir, 'screenshots');
  if (existsSync(shotsSource)) {
    copyDirectoryClean(shotsSource, shotsDest);
  } else {
    mkdirSync(shotsDest, { recursive: true });
  }

  try {
    const dossierBytes = buildDossier(outputDir, SCORER_CAPS);
    writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
  } catch (err) {
    if (err instanceof DossierError) {
      const limitTag = err.limit ? ` [limit: ${err.limit}]` : '';
      console.error(`Dossier rejected${limitTag}: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

runSubmissionPackager();
