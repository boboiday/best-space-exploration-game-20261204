// main.ts — hands the Starlight Salvage entry in.
// Copies game/ and screenshots/ from beside this file into the output
// directory, then asks the vendored dossier builder to write dossier.json
// there. The output directory is MAKEFUN_OUTPUT_DIR, or /output when the
// variable is unset. Standard library only; runs on Node 22.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError } from "./vendor/makefun-game.ts";

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || "/output");

// The caps this competition sets for the dossier: the text is capped at
// 160 KiB, at most 4 screenshots of 256 KiB each, and game/ holds at most
// 993 files and directories totalling 48 MiB, with paths of at most
// 1,000 bytes.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function abort(message) {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function main() {
  const gameDir = join(REPO_ROOT, "game");
  const shotsDir = join(REPO_ROOT, "screenshots");
  if (!existsSync(gameDir)) abort("game/ is missing from the repository");
  if (!existsSync(shotsDir)) abort("screenshots/ is missing from the repository");

  // Start from a clean output directory so a second run writes exactly
  // the same bytes as the first.
  mkdirSync(OUTPUT_DIR, { recursive: true });
  rmSync(join(OUTPUT_DIR, "game"), { recursive: true, force: true });
  rmSync(join(OUTPUT_DIR, "screenshots"), { recursive: true, force: true });
  rmSync(join(OUTPUT_DIR, "dossier.json"), { force: true });

  // Dereference while copying: the gate only accepts plain files under
  // game/, so a symlink in the repository must land as the file it points to.
  cpSync(gameDir, join(OUTPUT_DIR, "game"), { recursive: true, dereference: true });
  cpSync(shotsDir, join(OUTPUT_DIR, "screenshots"), { recursive: true, dereference: true });

  let dossier;
  try {
    dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  } catch (error) {
    if (error instanceof DossierError) {
      abort(`dossier refused: ${error.message}`);
    }
    throw error;
  }
  writeFileSync(join(OUTPUT_DIR, "dossier.json"), dossier);

  // Read the output back and confirm it landed whole: the dossier file
  // must match the bytes the builder returned, and the two copied trees
  // must hold the files the entry promises.
  const written = readFileSync(join(OUTPUT_DIR, "dossier.json"));
  if (!Buffer.from(dossier).equals(written)) abort("dossier.json on disk does not match the built dossier");
  const gameFiles = readdirSync(join(OUTPUT_DIR, "game"), { recursive: true });
  const shotFiles = readdirSync(join(OUTPUT_DIR, "screenshots"), { recursive: true });
  if (gameFiles.length === 0) abort("output game/ came out empty");
  if (shotFiles.length === 0) abort("output screenshots/ came out empty");
  console.log(`main.ts: wrote ${OUTPUT_DIR}/dossier.json (${dossier.length} bytes)`);
}

main();
