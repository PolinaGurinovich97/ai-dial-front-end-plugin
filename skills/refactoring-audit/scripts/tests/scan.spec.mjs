// node --test skills/refactoring-audit/scripts/tests/*.spec.mjs
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const scanner = resolve(dirname(fileURLToPath(import.meta.url)), '../scan.mjs');
const block = (name) =>
  Array.from(
    { length: 8 },
    (_, index) => `  const ${name}Value${index} = compute(${index}, 'shared');`,
  ).join('\n');
const shared = block('row');

let root;
const scan = (cwd, ...args) =>
  JSON.parse(
    execFileSync('node', [scanner, '--json', ...args], { cwd }).toString(),
  );
const tree = (name, files) => {
  const dir = join(root, name);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  return dir;
};

before(() => {
  root = mkdtempSync(join(tmpdir(), 'refactoring-scan-'));
});
after(() => rmSync(root, { recursive: true, force: true }));

test('resolves tsconfig paths, .js specifiers and tests outside the root', () => {
  const dir = tree('single', {
    'tsconfig.json': `{
      // comments and trailing commas are fine
      "compilerOptions": { "baseUrl": ".", "paths": { "@/*": ["src/*"], "~shared": ["src/shared.ts"], }, },
    }`,
    'src/main.tsx': `import { App } from '@/app/App';\nexport const run = () => App;\n`,
    'src/app/App.tsx': `import { helper } from './helper.js';\nimport value from '~shared';\nexport const App = () => <p>{helper(value)}</p>;\n`,
    'src/app/helper.ts': `export const helper = (value: number) => value;\n`,
    'src/shared.ts': `export default 1;\n`,
    'src/unused.ts': `export const unused = 1;\n`,
    'tests/helper.spec.ts': `import { helper } from '../src/app/helper';\nhelper(1);\n`,
  });
  const result = scan(dir);
  assert.equal(result.root, 'src');
  assert.deepEqual(result.unreferenced, ['src/unused.ts']);
});

test('finds import cycles and ignores type-only imports', () => {
  const dir = tree('cycles', {
    'src/a.ts': `import { b } from './b';\nexport const a = () => b;\n`,
    'src/b.ts': `import { c } from './c';\nexport const b = () => c;\n`,
    'src/c.ts': `import { a } from './a';\nexport const c = () => a;\n`,
    'src/x.ts': `import type { Y } from './y';\nexport type X = Y;\n`,
    'src/y.ts': `import { X } from './x';\nexport type Y = X;\n`,
  });
  const { cycles } = scan(dir);
  assert.equal(cycles.length, 1);
  assert.equal(cycles[0].size, 3);
  assert.deepEqual(cycles[0].example, [
    'src/a.ts',
    'src/b.ts',
    'src/c.ts',
    'src/a.ts',
  ]);
});

test('reports a block repeated in many files as one row', () => {
  const files = Object.fromEntries(
    ['one', 'two', 'three', 'four', 'five'].map((name) => [
      `src/${name}.ts`,
      `export const ${name} = () => {\n${shared}\n};\n`,
    ]),
  );
  const { duplicates } = scan(tree('duplicates', files));
  assert.equal(duplicates.length, 1);
  assert.equal(duplicates[0].files.length, 5);
  assert.equal(duplicates[0].blocks, 3);
});

test('resolves workspace packages when the root is one application', () => {
  const dir = tree('monorepo', {
    'package.json': `{"workspaces":["libs/*","apps/*"]}`,
    'libs/kit/package.json': `{"name":"@scope/kit"}`,
    'libs/kit/src/index.ts': `export * from './button';\n`,
    'libs/kit/src/button.ts': `export const button = 1;\n`,
    'libs/kit/src/orphan.ts': `export const orphan = 1;\n`,
    'apps/web/package.json': `{"name":"web"}`,
    'apps/web/src/main.ts': `import { button } from '@scope/kit';\nimport '@scope/kit/button';\nexport default button;\n`,
  });
  assert.deepEqual(scan(dir, '--root', 'libs/kit').unreferenced, [
    'libs/kit/src/orphan.ts',
  ]);
  assert.equal(scan(dir, '--root', 'apps/web').files, 1);
});

test('counts changes from Git and says when there is no history', () => {
  const dir = tree('history', {
    'src/busy.ts': 'export const busy = 1;\n',
    'src/quiet.ts': 'export const quiet = 1;\n',
  });
  assert.equal(scan(dir).changesKnown, false);
  const git = (...args) =>
    execFileSync(
      'git',
      ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args],
      { cwd: dir },
    );
  git('init', '-q');
  git('add', '.');
  git('commit', '-qm', 'one');
  for (const value of [2, 3]) {
    writeFileSync(join(dir, 'src/busy.ts'), `export const busy = ${value};\n`);
    git('commit', '-qam', `busy ${value}`);
  }
  const result = scan(dir);
  assert.equal(result.changesKnown, true);
  assert.deepEqual(result.mostChanged, [
    { file: 'src/busy.ts', lines: 2, changes: 3 },
  ]);
});

test('rejects bad arguments instead of printing empty lists', () => {
  const dir = tree('arguments', { 'src/a.ts': 'export const a = 1;\n' });
  const status = (...args) =>
    spawnSync('node', [scanner, ...args], { cwd: dir }).status;
  assert.equal(status('--top', 'abc'), 2);
  assert.equal(status('--window', '0'), 2);
  assert.equal(status('--root', 'missing'), 2);
  assert.equal(status('--root', '..'), 2);
  assert.equal(status('--frobnicate'), 2);
  assert.equal(status(), 0);
});
