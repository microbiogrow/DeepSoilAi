#!/usr/bin/env node
/**
 * Resilient macOS notarization + stapling for every DMG in release/.
 *
 * Why this exists:
 *   electron-builder runs notarization inline, per-architecture, in sequence
 *   (sign x64 -> notarize x64 -> dmg x64 -> sign arm64 -> ...). A transient
 *   Apple notary HTTP error during the x64 step throws and aborts the ENTIRE
 *   build, so the arm64 DMG is never produced. We therefore disable inline
 *   notarization (mac.notarize=false) and notarize the finished DMGs here,
 *   with retries, so a hiccup on one arch can never prevent the other from
 *   shipping.
 *
 * Requires env: APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID
 *   (sourced from .env.signing). If any are missing, notarization is skipped
 *   gracefully and the signed-but-unnotarized DMGs are left in place.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const releaseDir = join(__dirname, '..', 'release');

const APPLE_ID = process.env.APPLE_ID;
const APPLE_PASSWORD = process.env.APPLE_APP_SPECIFIC_PASSWORD;
const APPLE_TEAM_ID = process.env.APPLE_TEAM_ID;

const MAX_ATTEMPTS = 4;
const RETRY_DELAY_MS = 15_000;

function log(msg) {
  console.log(`[notarize] ${msg}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function listDmgs() {
  let entries = [];
  try {
    entries = readdirSync(releaseDir);
  } catch {
    return [];
  }
  return entries.filter((f) => f.toLowerCase().endsWith('.dmg')).map((f) => join(releaseDir, f));
}

/** Run notarytool submit --wait once. Returns { transient, accepted, id, raw }. */
function submitOnce(dmgPath) {
  const result = spawnSync(
    'xcrun',
    [
      'notarytool',
      'submit',
      dmgPath,
      '--apple-id',
      APPLE_ID,
      '--password',
      APPLE_PASSWORD,
      '--team-id',
      APPLE_TEAM_ID,
      '--output-format',
      'json',
      '--wait',
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  );

  const stdout = (result.stdout || '').trim();
  const stderr = (result.stderr || '').trim();
  const raw = stdout || stderr;

  let parsed = null;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    // Apple sometimes returns "Error: HTTP ..." plain text on transient
    // failures; treat any non-JSON / non-zero exit as transient and retry.
    return { transient: true, accepted: false, id: null, raw };
  }

  const status = parsed.status;
  if (status === 'Accepted') {
    return { transient: false, accepted: true, id: parsed.id, raw };
  }
  if (status === 'Invalid' || status === 'Rejected') {
    return { transient: false, accepted: false, id: parsed.id, raw };
  }
  // Unknown / "In Progress" / timeout — retry.
  return { transient: true, accepted: false, id: parsed.id, raw };
}

function printNotaryLog(submissionId) {
  if (!submissionId) return;
  const res = spawnSync(
    'xcrun',
    [
      'notarytool',
      'log',
      submissionId,
      '--apple-id',
      APPLE_ID,
      '--password',
      APPLE_PASSWORD,
      '--team-id',
      APPLE_TEAM_ID,
    ],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
  );
  if (res.stdout) console.log(res.stdout);
  if (res.stderr) console.error(res.stderr);
}

function staple(dmgPath) {
  const res = spawnSync('xcrun', ['stapler', 'staple', dmgPath], { encoding: 'utf8' });
  if (res.status !== 0) {
    log(`stapling FAILED for ${dmgPath}`);
    if (res.stdout) console.log(res.stdout);
    if (res.stderr) console.error(res.stderr);
    return false;
  }
  return true;
}

async function notarizeDmg(dmgPath) {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    log(`submitting ${dmgPath} (attempt ${attempt}/${MAX_ATTEMPTS})`);
    const outcome = submitOnce(dmgPath);

    if (outcome.accepted) {
      log(`accepted (id=${outcome.id}); stapling...`);
      if (!staple(dmgPath)) return false;
      log(`stapled OK: ${dmgPath}`);
      return true;
    }

    if (!outcome.transient) {
      log(`notarization rejected for ${dmgPath} (id=${outcome.id})`);
      printNotaryLog(outcome.id);
      return false;
    }

    log(`transient failure: ${outcome.raw.split('\n')[0]}`);
    if (attempt < MAX_ATTEMPTS) {
      log(`retrying in ${RETRY_DELAY_MS / 1000}s...`);
      await sleep(RETRY_DELAY_MS);
    }
  }
  log(`giving up after ${MAX_ATTEMPTS} attempts: ${dmgPath}`);
  return false;
}

async function main() {
  if (!APPLE_ID || !APPLE_PASSWORD || !APPLE_TEAM_ID) {
    log('APPLE_ID / APPLE_APP_SPECIFIC_PASSWORD / APPLE_TEAM_ID not set — skipping notarization.');
    log('DMGs are signed but NOT notarized. Source .env.signing before building to notarize.');
    return;
  }

  const dmgs = listDmgs();
  if (dmgs.length === 0) {
    log('no DMGs found in release/ — nothing to notarize.');
    return;
  }

  log(`found ${dmgs.length} DMG(s): ${dmgs.map((d) => d.split('/').pop()).join(', ')}`);

  // Notarize every DMG; a failure on one must not stop the others.
  const results = [];
  for (const dmg of dmgs) {
    const ok = await notarizeDmg(dmg);
    results.push({ dmg, ok });
  }

  const failed = results.filter((r) => !r.ok);
  log('summary:');
  for (const r of results) {
    log(`  ${r.ok ? 'OK ' : 'FAIL'}  ${r.dmg.split('/').pop()}`);
  }

  if (failed.length > 0) {
    log(`${failed.length} DMG(s) not notarized. The DMGs still exist and are signed.`);
    process.exit(1);
  }
  log('all DMGs notarized and stapled.');
}

main().catch((err) => {
  console.error('[notarize] unexpected error:', err);
  process.exit(1);
});
