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

const POLL_INTERVAL_MS = 30_000;   // check Apple every 30s
const POLL_TOTAL_TIMEOUT_MS = 600_000; // give up after 10 min per submission

function runNotarytool(args, timeoutMs = 120_000) {
  return spawnSync('xcrun', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: timeoutMs });
}

/** Submit a DMG (no --wait). Returns { submitted, submissionId, raw }. */
function submitDmg(dmgPath) {
  const result = runNotarytool([
    'notarytool', 'submit', dmgPath,
    '--apple-id', APPLE_ID,
    '--password', APPLE_PASSWORD,
    '--team-id', APPLE_TEAM_ID,
    '--output-format', 'json',
  ]);

  const raw = (result.stdout || result.stderr || '').trim();
  let parsed = null;
  try { parsed = JSON.parse(result.stdout || ''); } catch { /* not JSON */ }

  if (parsed && parsed.id) {
    return { submitted: true, submissionId: parsed.id, raw };
  }
  return { submitted: false, submissionId: null, raw };
}

/** Poll notarytool info until Accepted/Invalid/Rejected or timeout. */
async function pollUntilResolved(submissionId) {
  const start = Date.now();
  while (Date.now() - start < POLL_TOTAL_TIMEOUT_MS) {
    await sleep(POLL_INTERVAL_MS);
    const result = runNotarytool([
      'notarytool', 'info', submissionId,
      '--apple-id', APPLE_ID,
      '--password', APPLE_PASSWORD,
      '--team-id', APPLE_TEAM_ID,
      '--output-format', 'json',
    ]);

    const raw = (result.stdout || result.stderr || '').trim();
    let parsed = null;
    try { parsed = JSON.parse(result.stdout || ''); } catch { continue; }

    if (!parsed || !parsed.status) continue;

    const status = parsed.status;
    if (status === 'Accepted') return { accepted: true, id: submissionId, raw };
    if (status === 'Invalid' || status === 'Rejected') return { accepted: false, id: submissionId, raw };
    // Still "In Progress" — poll again next interval.
  }
  // Timed out — treat as transient so caller can retry.
  return { accepted: false, id: submissionId, raw: 'poll timeout', transient: true };
}

function printNotaryLog(submissionId) {
  if (!submissionId) return;
  const res = runNotarytool([
    'notarytool', 'log', submissionId,
    '--apple-id', APPLE_ID,
    '--password', APPLE_PASSWORD,
    '--team-id', APPLE_TEAM_ID,
  ]);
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
    const submitResult = submitDmg(dmgPath);

    if (!submitResult.submitted) {
      log(`submit failed: ${submitResult.raw.split('\n')[0]}`);
      if (attempt < MAX_ATTEMPTS) {
        log(`retrying in ${RETRY_DELAY_MS / 1000}s...`);
        await sleep(RETRY_DELAY_MS);
      }
      continue;
    }

    log(`submitted (id=${submitResult.submissionId}); polling up to ${POLL_TOTAL_TIMEOUT_MS / 1000}s...`);
    const pollResult = await pollUntilResolved(submitResult.submissionId);

    if (pollResult.accepted) {
      log(`accepted (id=${pollResult.id}); stapling...`);
      if (!staple(dmgPath)) return false;
      log(`stapled OK: ${dmgPath}`);
      return true;
    }

    if (!pollResult.transient) {
      // Permanent rejection — don't retry, just log and fail.
      log(`notarization rejected for ${dmgPath} (id=${pollResult.id})`);
      printNotaryLog(pollResult.id);
      return false;
    }

    log(`poll timed out for ${dmgPath} (id=${pollResult.id})`);
    if (attempt < MAX_ATTEMPTS) {
      log(`resubmitting in ${RETRY_DELAY_MS / 1000}s...`);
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
