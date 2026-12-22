#!/usr/bin/env node
// Read-only refactoring scanner for a React/TypeScript source tree.
//
//   node <skill-dir>/scripts/scan.mjs [--root src|.] [--top 15]
//        [--min-lines 200] [--window 6] [--since "6 months ago"] [--json]
//
// It lists candidates per category; it proves nothing. Open each file before
// reporting a finding. It never writes anything; the only command it runs is
// `git log`, for the change counts.
//
// Imports are resolved for relative paths, the `paths` of the tsconfig files
// in the working directory and between it and --root, and the packages of npm
// workspaces. Imports it cannot resolve (other packages, generated code) are
// ignored, so "nothing imports" and "no test" are hints, not proof.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import {
  basename,
  dirname,
  extname,
  join,
  relative as nativeRelative,
  resolve,
  sep,
} from 'node:path';
import { parseArgs } from 'node:util';

/* Relative paths always use `/`, so that patterns and the report read the
   same on Windows. */
const relative = (from, to) => nativeRelative(from, to).split(sep).join('/');

const USAGE =
  'usage: scan.mjs [--root <folder>] [--top <n>] [--min-lines <n>] [--window <n>] [--since <git date>] [--json]';
const fail = (message) => {
  console.error(message);
  process.exit(2);
};
let options;
try {
  ({ values: options } = parseArgs({
    options: {
      root: { type: 'string' },
      top: { type: 'string', default: '15' },
      'min-lines': { type: 'string', default: '200' },
      window: { type: 'string', default: '6' },
      since: { type: 'string', default: '6 months ago' },
      json: { type: 'boolean', default: false },
    },
  }));
} catch (error) {
  fail(`${error.message}\n${USAGE}`);
}
const positive = (name) => {
  const value = Number(options[name]);
  if (!Number.isInteger(value) || value < 1) {
    fail(`--${name} takes a whole number above zero, not "${options[name]}".`);
  }
  return value;
};
const cwd = process.cwd();
// Default root: src/ when present, otherwise the repository root (monorepos).
const root = resolve(
  cwd,
  options.root ?? (existsSync(resolve(cwd, 'src')) ? 'src' : '.'),
);
const top = positive('top');
const minLines = positive('min-lines');
const window = positive('window');
const json = options.json;

if (!existsSync(root)) fail(`no such folder: ${root}`);
if (relative(cwd, root).startsWith('..')) {
  fail(`--root must be inside the directory the scanner runs in (${cwd}).`);
}

const SOURCE = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs']);
const SKIPPED = new Set([
  'node_modules',
  'dist',
  'build',
  'out',
  'coverage',
  'storybook-static',
  'tmp',
]);
const isTest = (path) =>
  /\.(spec|test)\.[cm]?[jt]sx?$/.test(path) ||
  /(^|\/)(tests?|__tests__|__mocks__|mocks)\//.test(path);
const isDeclaration = (path) => path.endsWith('.d.ts');

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIPPED.has(entry.name) || entry.name.startsWith('.')) return [];
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return walk(path);
    return SOURCE.has(extname(entry.name)) ? [path] : [];
  });

// The import graph covers the whole working directory, so that importers
// outside a narrower --root (another application, a library, a test folder)
// still count; reports stay limited to --root.
const graphRoot = cwd;
const inScope = (path) => !relative(root, path).startsWith('..');
const files = walk(graphRoot).map((path) => {
  const source = readFileSync(path, 'utf8');
  return {
    path,
    rel: relative(cwd, path),
    source,
    lines: source.split('\n').length,
    test: isTest(relative(cwd, path)),
    declaration: isDeclaration(path),
    component: path.endsWith('.tsx') || path.endsWith('.jsx'),
  };
});
const app = files.filter(
  (file) => !file.test && !file.declaration && inScope(file.path),
);

// Tolerant JSON for tsconfig files: comments and trailing commas are allowed.
const readJsonc = (path) => {
  try {
    const text = readFileSync(path, 'utf8')
      .replace(
        /("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
        (match, string) => string ?? '',
      )
      .replace(/,(\s*[}\]])/g, '$1');
    return JSON.parse(text);
  } catch {
    return null;
  }
};

// Aliases: `{ prefix, suffix, wildcard, targets }`, longest prefix first.
const aliases = [];
const configFolders = [cwd];
for (let dir = root; dir !== cwd; dir = dirname(dir)) configFolders.push(dir);
for (const folder of configFolders) {
  const configs = readdirSync(folder).filter((name) =>
    /^tsconfig(\.[\w-]+)?\.json$/.test(name),
  );
  for (const name of configs) {
    const compiler = readJsonc(join(folder, name))?.compilerOptions;
    if (!compiler?.paths) continue;
    const base = resolve(folder, compiler.baseUrl ?? '.');
    for (const [pattern, targets] of Object.entries(compiler.paths)) {
      const [prefix, suffix] = pattern.split('*');
      aliases.push({
        prefix,
        suffix: suffix ?? '',
        wildcard: pattern.includes('*'),
        targets: targets.map((target) => resolve(base, target)),
      });
    }
  }
}
// npm workspaces: a package name stands for its folder and its src/ folder.
const workspaces = readJsonc(join(cwd, 'package.json'))?.workspaces;
for (const pattern of Array.isArray(workspaces)
  ? workspaces
  : (workspaces?.packages ?? [])) {
  const folders = pattern.endsWith('/*')
    ? (existsSync(join(cwd, pattern.slice(0, -2)))
        ? readdirSync(join(cwd, pattern.slice(0, -2)), { withFileTypes: true })
        : []
      )
        .filter((entry) => entry.isDirectory())
        .map((entry) => join(cwd, pattern.slice(0, -2), entry.name))
    : [join(cwd, pattern)];
  for (const folder of folders) {
    const name = readJsonc(join(folder, 'package.json'))?.name;
    if (!name) continue;
    const homes = [join(folder, 'src'), folder];
    aliases.push(
      { prefix: name, suffix: '', wildcard: false, targets: homes },
      {
        prefix: `${name}/`,
        suffix: '',
        wildcard: true,
        targets: homes.map((home) => join(home, '*')),
      },
    );
  }
}
aliases.sort((a, b) => b.prefix.length - a.prefix.length);

const byPath = new Map(files.map((file) => [file.path, file]));
// `./view.js` in TypeScript source names `view.ts` or `view.tsx`.
const EMITTED = { '.js': ['.ts', '.tsx'], '.jsx': ['.tsx'], '.mjs': ['.mts'] };
const fileAt = (base) => {
  const emitted = EMITTED[extname(base)] ?? [];
  const candidates = [
    base,
    ...emitted.map((ext) => base.slice(0, -extname(base).length) + ext),
    ...[...SOURCE].map((ext) => base + ext),
    ...[...SOURCE].map((ext) => join(base, `index${ext}`)),
  ];
  return candidates.find((candidate) => byPath.has(candidate)) ?? null;
};
const resolveImport = (from, specifier) => {
  if (specifier.startsWith('.')) {
    return fileAt(resolve(dirname(from), specifier));
  }
  for (const alias of aliases) {
    const matches = alias.wildcard
      ? specifier.startsWith(alias.prefix) && specifier.endsWith(alias.suffix)
      : specifier === alias.prefix;
    if (!matches) continue;
    const rest = alias.wildcard
      ? specifier.slice(
          alias.prefix.length,
          specifier.length - alias.suffix.length,
        )
      : '';
    for (const target of alias.targets) {
      // resolve() normalizes the separators that `rest` brings in on Windows.
      const found = fileAt(resolve(target.replace('*', rest)));
      if (found) return found;
    }
  }
  return null;
};
const importPattern =
  /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s*['"]([^'"]+)['"]/g;
const importers = new Map(files.map((file) => [file.path, new Set()]));
const imports = new Map();
for (const file of files) {
  const list = [];
  for (const match of file.source.matchAll(importPattern)) {
    const specifier = match[1] ?? match[2] ?? match[3];
    const target = resolveImport(file.path, specifier);
    // `import type` vanishes at build time, so it cannot close a cycle.
    const typeOnly = /^(?:import|export)\s+type\b/.test(match[0]);
    list.push({ specifier, target, typeOnly });
    if (target && target !== file.path) importers.get(target).add(file.path);
  }
  imports.set(file.path, list);
}

const count = (source, pattern) => (source.match(pattern) ?? []).length;

// How often each file changed: a large file nobody touches ranks below a
// medium one that changes every week. Null when Git cannot answer.
const changes = (() => {
  try {
    const log = execFileSync(
      'git',
      [
        'log',
        `--since=${options.since}`,
        '--relative',
        '--name-only',
        '--format=',
        '--',
        relative(cwd, root) || '.',
      ],
      { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );
    const counts = new Map();
    for (const line of log.split('\n')) {
      if (line) counts.set(line, (counts.get(line) ?? 0) + 1);
    }
    return counts;
  } catch {
    return null;
  }
})();
const changed = (file) => changes?.get(file.rel.split('\\').join('/')) ?? 0;

// 1. Largest modules.
const largest = app
  .filter((file) => file.lines >= minLines)
  .sort((a, b) => b.lines - a.lines)
  .slice(0, top)
  .map((file) => ({
    file: file.rel,
    lines: file.lines,
    changes: changed(file),
  }));

// 1b. Most changed files.
const mostChanged = app
  .map((file) => ({
    file: file.rel,
    lines: file.lines,
    changes: changed(file),
  }))
  .filter((row) => row.changes > 1)
  .sort((a, b) => b.changes - a.changes || b.lines - a.lines)
  .slice(0, top);

// 2. Hook-heavy components.
const hookHeavy = app
  .filter((file) => file.component)
  .map((file) => {
    const hooks = {
      useState: count(file.source, /\buseState\s*[<(]/g),
      useReducer: count(file.source, /\buseReducer\s*[<(]/g),
      useEffect: count(file.source, /\buse(?:Layout)?Effect\s*\(/g),
      useMemo: count(file.source, /\buseMemo\s*\(/g),
      useCallback: count(file.source, /\buseCallback\s*\(/g),
      useRef: count(file.source, /\buseRef\s*[<(]/g),
      custom: count(file.source, /\buse[A-Z]\w*\s*\(/g),
    };
    const state = hooks.useState + hooks.useReducer;
    const score =
      state * 2 + hooks.useEffect * 3 + hooks.useMemo + hooks.useCallback;
    return {
      file: file.rel,
      lines: file.lines,
      changes: changed(file),
      ...hooks,
      score,
    };
  })
  .filter(
    (row) =>
      row.useEffect >= 2 ||
      row.useState + row.useReducer >= 4 ||
      row.score >= 10,
  )
  .sort((a, b) => b.score - a.score)
  .slice(0, top);

// 3. Several components in one file (PascalCase declarations that return JSX).
const declaration =
  /^(?:export\s+)?(?:const|function)\s+([A-Z]\w*)\s*(?:=\s*(?:\([^)]*\)|\w+)\s*(?::[^=]*)?=>|\()/gm;
const multiComponent = app
  .filter((file) => file.component)
  .map((file) => {
    const names = [...file.source.matchAll(declaration)]
      .map((match) => match[1])
      .filter((name, index, all) => all.indexOf(name) === index)
      .filter((name) =>
        new RegExp(`<${name}[\\s/>]|return\\s*\\(?\\s*<`).test(file.source),
      );
    const nested = count(
      file.source,
      /\n {2,}(?:const|function)\s+[A-Z]\w*\s*(?:=\s*\(|\()/g,
    );
    return { file: file.rel, components: names, nested };
  })
  .filter((row) => row.components.length > 1 || row.nested > 0)
  .sort(
    (a, b) => b.components.length + b.nested - (a.components.length + a.nested),
  )
  .slice(0, top);

// 4. Boundary leaks: UI files that reach into API, environment, routing or storage.
const uiFolder = /(^|\/)(components|pages|screens|views|ui)\//;
const boundary = app
  .filter((file) => file.component && uiFolder.test(file.rel))
  .map((file) => {
    const reasons = [];
    for (const { specifier } of imports.get(file.path)) {
      if (/(^|\/)(api|services?|http|client)(\/|$)/.test(specifier))
        reasons.push(`imports ${specifier}`);
    }
    if (/\bfetch\s*\(/.test(file.source)) reasons.push('calls fetch');
    if (/import\.meta\.env/.test(file.source))
      reasons.push('reads import.meta.env');
    if (/\bwindow\.location\b/.test(file.source))
      reasons.push('reads window.location');
    if (/\b(localStorage|sessionStorage)\b/.test(file.source))
      reasons.push('uses web storage');
    return { file: file.rel, reasons };
  })
  .filter((row) => row.reasons.length)
  .slice(0, top);

// 5. Repeated line blocks across files (duplication candidates).
const normalize = (line) => line.replace(/\s+/g, ' ').trim();
const trivial = (line) =>
  line.length < 12 ||
  /^(\/\/|\/\*|\*|import |export \{|\}|\);?|<\/|\{\/\*)/.test(line) ||
  /^[{}()[\];,]*$/.test(line);
// A window is kept as a short hash; its first line is kept for the report.
const windows = new Map();
for (const file of app) {
  const lines = file.source
    .split('\n')
    .map(normalize)
    .filter((line) => !trivial(line));
  for (let index = 0; index + window <= lines.length; index += 1) {
    const key = createHash('sha1')
      .update(lines.slice(index, index + window).join('\n'))
      .digest('base64')
      .slice(0, 16);
    const entry = windows.get(key) ?? {
      files: new Set(),
      sample: lines[index],
    };
    entry.files.add(file.rel);
    windows.set(key, entry);
  }
}
// One row per set of files that share blocks: a block repeated in ten files
// is one row with ten files, not forty-five pairs.
const groups = new Map();
for (const { files: set, sample } of windows.values()) {
  if (set.size < 2) continue;
  const list = [...set].sort();
  const id = list.join('\n');
  const entry = groups.get(id) ?? { files: list, blocks: 0, sample };
  entry.blocks += 1;
  groups.set(id, entry);
}
const duplicates = [...groups.values()]
  .sort((a, b) => b.blocks * b.files.length - a.blocks * a.files.length)
  .slice(0, top);

// 6. Modules nothing imports.
const entry = /(^|\/)(main|index|app|vite-env|setup)\.[cm]?[jt]sx?$/;
const unreferenced = app
  .filter(
    (file) => importers.get(file.path).size === 0 && !entry.test(file.rel),
  )
  .map((file) => file.rel)
  .sort();

// 6b. Import cycles: groups of modules that reach each other through imports
// that survive the build (Tarjan's strongly connected components).
const cycles = (() => {
  const scoped = new Set(app.map((file) => file.path));
  const edges = new Map(
    app.map((file) => [
      file.path,
      [
        ...new Set(
          imports
            .get(file.path)
            .filter(({ target, typeOnly }) => !typeOnly && scoped.has(target))
            .map(({ target }) => target),
        ),
      ].filter((target) => target !== file.path),
    ]),
  );
  const index = new Map();
  const low = new Map();
  const onStack = new Set();
  const stack = [];
  const found = [];
  for (const start of scoped) {
    if (index.has(start)) continue;
    const work = [{ node: start, next: 0 }];
    while (work.length) {
      const frame = work.at(-1);
      const { node } = frame;
      if (frame.next === 0) {
        index.set(node, index.size);
        low.set(node, index.get(node));
        stack.push(node);
        onStack.add(node);
      }
      const target = edges.get(node)[frame.next];
      frame.next += 1;
      if (target === undefined) {
        work.pop();
        const parent = work.at(-1)?.node;
        if (parent) low.set(parent, Math.min(low.get(parent), low.get(node)));
        if (low.get(node) !== index.get(node)) continue;
        const group = [];
        let member;
        do {
          member = stack.pop();
          onStack.delete(member);
          group.push(member);
        } while (member !== node);
        if (group.length > 1) found.push(group);
      } else if (!index.has(target)) {
        work.push({ node: target, next: 0 });
      } else if (onStack.has(target)) {
        low.set(node, Math.min(low.get(node), index.get(target)));
      }
    }
  }
  // The shortest way from a module back to itself, as an example to read.
  const loop = (group) => {
    const inside = new Set(group);
    const first = [...group].sort()[0];
    const from = new Map();
    const queue = [first];
    while (queue.length) {
      const node = queue.shift();
      for (const target of edges.get(node)) {
        if (!inside.has(target)) continue;
        if (target === first) {
          const path = [node];
          while (path[0] !== first) path.unshift(from.get(path[0]));
          return [...path, first];
        }
        if (!from.has(target)) {
          from.set(target, node);
          queue.push(target);
        }
      }
    }
    return [first];
  };
  return found
    .map((group) => ({
      size: group.length,
      example: loop(group).map((path) => relative(cwd, path)),
    }))
    .sort((a, b) => b.size - a.size)
    .slice(0, top);
})();

// 7. JSX text that bypasses i18n (visible text or accessible names as literals).
const jsxText = /^\s*(?:<[^>]+>)?\s*([A-Z][a-z]{2,}[^<{}]*?)\s*(?:<|$)/;
const attributeText =
  /(?<![-\w])(?:aria-label|title|placeholder|alt)\s*=\s*"[A-Za-z][^"]*"/;
const hardCoded = [];
for (const file of app.filter((f) => f.component)) {
  file.source.split('\n').forEach((line, index) => {
    if (/\bt\(|i18n|useTranslation|^\s*(?:\/\/|\*|\/\*)/.test(line)) return;
    const text = jsxText.exec(line);
    if (
      (text &&
        !/^(import|export|const|let|return|function|type|interface|if|switch|case|throw|new)\b/.test(
          text[1],
        ) &&
        /<\//.test(line)) ||
      attributeText.test(line)
    ) {
      hardCoded.push({
        file: file.rel,
        line: index + 1,
        text: line.trim().slice(0, 100),
      });
    }
  });
}

// 8. Source files without a co-located test.
const specNames = new Set(
  files
    .filter((file) => file.test)
    .map((file) =>
      basename(file.path).replace(/\.(spec|test)(\.[cm]?[jt]sx?)$/, '$2'),
    ),
);
const importedByTest = new Set(
  files
    .filter((file) => file.test)
    .flatMap((file) => imports.get(file.path).map((entry) => entry.target)),
);
const untested = app
  .filter(
    (file) =>
      !specNames.has(basename(file.path)) &&
      !importedByTest.has(file.path) &&
      !entry.test(file.rel) &&
      file.lines >= 40,
  )
  .sort((a, b) => b.lines - a.lines)
  .map((file) => ({ file: file.rel, lines: file.lines }))
  .slice(0, top);

// 9. Folder summary.
const folders = new Map();
for (const file of app) {
  const folder = relative(cwd, dirname(file.path));
  folders.set(folder, (folders.get(folder) ?? 0) + 1);
}
const structure = [...folders]
  .map(([folder, count]) => ({ folder, files: count }))
  .sort((a, b) => b.files - a.files);

const result = {
  root: relative(cwd, root) || '.',
  files: app.length,
  tests: files.filter((file) => file.test && inScope(file.path)).length,
  thresholds: { minLines, window, top, since: options.since },
  changesKnown: changes !== null,
  largest,
  mostChanged,
  hookHeavy,
  multiComponent,
  boundary,
  duplicates,
  unreferenced,
  cycles,
  hardCoded: hardCoded.slice(0, top * 2),
  hardCodedTotal: hardCoded.length,
  untested,
  structure,
};

if (json) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

const section = (title, rows, render, empty = 'none') => {
  console.log(`\n## ${title}\n`);
  if (!rows.length) return console.log(empty);
  for (const row of rows) console.log(`- ${render(row)}`);
};
console.log(
  `# Refactoring scan: ${result.root} (${result.files} source files, ${result.tests} test files)`,
);
console.log(
  `Candidates only; confirm each by reading the code. Thresholds: min-lines ${minLines}, window ${window}, top ${top}.`,
);
if (!changes) {
  console.log(
    'Git gave no history here, so the change counts are missing; rank by size alone.',
  );
}
const times = (r) =>
  changes ? `, changed ${r.changes} times since ${options.since}` : '';
section(
  'Largest modules',
  largest,
  (r) => `${r.file}: ${r.lines} lines${times(r)}`,
);
section(
  `Most changed files (since ${options.since})`,
  mostChanged,
  (r) => `${r.file}: ${r.changes} changes, ${r.lines} lines`,
  changes ? 'none' : 'not available',
);
section(
  'Hook-heavy components',
  hookHeavy,
  (r) =>
    `${r.file}: ${r.lines} lines, useState ${r.useState}, useEffect ${r.useEffect}, useMemo ${r.useMemo}, useCallback ${r.useCallback}, useRef ${r.useRef}, custom hooks ${r.custom}${times(r)}`,
);
section(
  'Several components per file',
  multiComponent,
  (r) =>
    `${r.file}: ${r.components.join(', ') || 'nested only'}${r.nested ? ` (+${r.nested} nested)` : ''}`,
);
section(
  'Boundary candidates in UI folders',
  boundary,
  (r) => `${r.file}: ${r.reasons.join('; ')}`,
);
section(
  'Repeated line blocks across files',
  duplicates,
  (r) =>
    `${r.files.length > 4 ? `${r.files.length} files (${r.files.slice(0, 4).join(', ')}, …)` : r.files.join(' <> ')}: ${r.blocks} shared ${window}-line windows, starts "${r.sample.slice(0, 60)}"`,
);
section(
  'Modules nothing imports',
  unreferenced.map((file) => ({ file })),
  (r) => r.file,
);
section(
  'Import cycles',
  cycles,
  (r) => `${r.size} modules, for example ${r.example.join(' → ')}`,
);
section(
  `JSX text or attributes outside i18n (${hardCoded.length} lines)`,
  result.hardCoded,
  (r) => `${r.file}:${r.line} ${r.text}`,
);
section(
  'Source files without a test by name or import (≥40 lines)',
  untested,
  (r) => `${r.file}: ${r.lines} lines`,
);
section('Files per folder', structure, (r) => `${r.folder}: ${r.files}`);
