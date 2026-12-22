// The profile hand-off (December 22, 2026): a finished Daily's sealed receipt
// also goes to the player's HoopsMatic profile, only on hoopsmatic.com, never
// waited for, and never in the game's way. Runs the function as published.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const fn = src.match(/function sendProfile\(receipt\) \{[\s\S]*?\n\}\n/);

test('sendProfile: one small same-origin POST on hoopsmatic.com, nothing elsewhere, no error ever', async () => {
  assert.ok(fn, 'in the page');
  assert.equal(src.split('/profile/api/result\'').length, 2, 'one place sends it');
  const run = (hostname, receipt, fetch) => {
    const sent = [];
    vm.runInNewContext(fn[0] + '\nsendProfile(receipt);', { location: { hostname }, receipt, JSON, fetch: (u, o) => { sent.push([u, o]); return fetch ? fetch() : Promise.resolve({}); } });
    return sent;
  };
  const [[url, o]] = run('hoopsmatic.com', 'hmr1.a.b');
  assert.equal(url, '/profile/api/result');
  assert.deepEqual([o.method, o.keepalive, o.headers['Content-Type'], o.body], ['POST', true, 'application/json', '{"receipt":"hmr1.a.b"}']);
  assert.equal(run('localhost', 'hmr1.a.b').length, 0);
  assert.equal(run('hoopsmatic.com', undefined).length, 0, 'no receipt, nothing sent');
  run('hoopsmatic.com', 'hmr1.a.b', () => Promise.reject(new Error('down')));
  run('hoopsmatic.com', 'hmr1.a.b', () => { throw new Error('blocked'); });
  await new Promise((r) => setTimeout(r, 10));
});

test('sent where the badge receipt arrives, for a Daily only', () => {
  assert.match(src, /sendBadge\(\);\n  if \(p\.kind === 'd' && RUN\.badge\) sendProfile\(RUN\.badge\);/);
});
