// Download Deep Cut's player files (data/sources.lock.json) into
// .cache/sources/<id>.json and refuse any whose sha256 differs from the lock.
// Public files, no token, no Action needed.
//
// Read from Deep Cut's public site (GitHub Pages), not its repo: the Deep Cut
// repo is private since Dec 15, 2026, so raw.githubusercontent.com answers 404.
// Deep Cut's weekly refresh publishes the two files Puzzle Maker reads:
//   puzzle-maker/facts.json  its facts trimmed to what scripts/lib/data.mjs reads
//   players.json             the same file the Deep Cut page uses
//
//   node scripts/pull-data.mjs            exactly what the lock pins (sha256)
//   node scripts/pull-data.mjs --latest   what Deep Cut publishes now, lock updated
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const lock = JSON.parse(readFileSync(ROOT + 'data/sources.lock.json', 'utf8'));
mkdirSync(ROOT + '.cache/sources', { recursive: true });
const latest = process.argv.includes('--latest');

let bad = 0;
for (const s of lock.sources) {
  const res = await fetch(`${s.url}?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${res.status} ${s.url}`);
  const text = await res.text();
  const sha = createHash('sha256').update(text).digest('hex');
  let asOf = null;
  try { asOf = JSON.parse(text).asOf || null; } catch { throw new Error(`${s.id}: not JSON (${s.url})`); }
  if (latest) { s.sha256 = sha; s.asOf = asOf; }
  else if (sha !== s.sha256) {
    console.error(`${s.id}: Deep Cut now publishes a newer file than the lock pins (as of ${asOf}). Run node scripts/pull-data.mjs --latest to move the pin.`);
    bad++; continue;
  }
  writeFileSync(`${ROOT}.cache/sources/${s.id}.json`, text);
  console.log(`${s.id.padEnd(8)} ${sha.slice(0, 12)} ok${asOf ? ' (as of ' + asOf + ')' : ''}`);
}
if (bad) process.exit(1);
if (latest) writeFileSync(ROOT + 'data/sources.lock.json', JSON.stringify(lock, null, 1) + '\n');
