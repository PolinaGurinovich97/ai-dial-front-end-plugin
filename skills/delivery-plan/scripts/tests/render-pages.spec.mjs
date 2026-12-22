// The checks render-pages.mjs makes before it needs a browser.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../render-pages.mjs',
);
let ui;
let app;
const run = (...args) => {
  const { status, stdout, stderr } = spawnSync('node', [script, ...args]);
  return { status, stdout: String(stdout), stderr: String(stderr) };
};

before(() => {
  ui = mkdtempSync(join(tmpdir(), 'render-pages-'));
  writeFileSync(join(ui, 'package.json'), '{"name":"no-such-application"}');
  app = join(ui, 'pages.mjs');
  writeFileSync(
    app,
    `export const options = { os: { type: 'string', default: 'windows' } };
     export default async () => ({ pages: { start: { url: '/' }, help: { url: '/help' } }, routes: () => ({}) });`,
  );
});
after(() => rmSync(ui, { recursive: true, force: true }));

test('lists the pages and the options of a page set', () => {
  const { status, stdout } = run('--ui', ui, '--app', app, '--list');
  assert.equal(status, 0);
  assert.match(stdout, /^start\nhelp\n/);
  assert.match(stdout, /--os \(default: windows\)/);
});

test('names the missing page set', () => {
  const { status, stderr } = run('--ui', ui, '--out', ui);
  assert.equal(status, 2);
  assert.match(stderr, /no page set for no-such-application/);
});

test('rejects wrong lists before starting anything', () => {
  const bad = (...args) => run('--ui', ui, '--app', app, '--out', ui, ...args);
  assert.match(bad('--widths', 'abc').stderr, /--widths takes.*not abc/);
  assert.match(bad('--widths', '1440,10').stderr, /not 10/);
  assert.match(bad('--themes', 'blue').stderr, /--themes takes.*not blue/);
  assert.match(bad('--pages', 'nope').stderr, /Unknown pages: nope/);
  assert.match(bad('--frobnicate').stderr, /frobnicate/);
  for (const args of [
    ['--widths', 'abc'],
    ['--themes', ''],
    ['--frobnicate'],
  ]) {
    assert.equal(bad(...args).status, 2);
  }
  assert.equal(run('--out', ui).status, 2);
});
