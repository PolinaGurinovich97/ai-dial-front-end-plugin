#!/usr/bin/env node
/*
 * Lists user-visible text in a DIAL front-end application that does not go
 * through translation. It only finds candidates — every hit still has to be
 * read in context (see SKILL.md).
 *
 * Adapted from ai-dial-chat's .claude/skills/i18n-strings for applications
 * (the library `*Labels` checks are not included). Run it from the project root:
 *
 *   node <skill-dir>/scan.mjs                         # every source root (src/, apps/*\/src, packages/*\/src)
 *   node <skill-dir>/scan.mjs apps/garden/src         # given source roots only
 *   node <skill-dir>/scan.mjs --base origin/main      # files changed on this branch, uncommitted and untracked too
 *   node <skill-dir>/scan.mjs --locale src/i18n/en.json
 *   node <skill-dir>/scan.mjs --json
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const ROOT = process.cwd();

const args = process.argv.slice(2);
const isJson = args.includes('--json');
const valueOf = (flag) => {
  const index = args.indexOf(flag);
  return index === -1 ? null : args[index + 1];
};
const base = valueOf('--base');
const localeOverride = valueOf('--locale');
const flagValues = new Set([base, localeOverride].filter(Boolean));
const rootArgs = args.filter(
  (arg) => !arg.startsWith('--') && !flagValues.has(arg),
);

/* Props and attributes whose value a user reads or hears. */
const TEXT_ATTRS = [
  'title',
  'aria-label',
  'aria-description',
  'aria-roledescription',
  'aria-valuetext',
  'placeholder',
  'alt',
  'label',
  'tooltip',
  'ariaLabel',
  'description',
  'message',
  'caption',
  'emptyText',
  'emptyStateText',
  'confirmLabel',
  'cancelLabel',
  'heading',
  'subtitle',
];
const LITERAL_ATTR_RE = new RegExp(
  `(?:^|\\s)(${TEXT_ATTRS.join('|')})=(?:"([^"]*[A-Za-z][^"]*)"|\\{\\s*(['"\`])([^'"\`]*[A-Za-z][^'"\`]*)\\3\\s*\\})`,
  'g',
);
/* `{'Save'}` / `{"Save"}` as a JSX child. */
const JSX_STRING_CHILD_RE = />\s*\{\s*(['"`])([^'"`]*[A-Za-z][^'"`]*)\1\s*\}/g;
/* `>Save</`, `>Save {` or `} items <`. A `<` glued to a word (`Promise<T>`) is
   a generic, not JSX, and `=>` is an arrow, not a tag end. */
const JSX_INLINE_TEXT_RE =
  /(?:(?<!=)>|\})([^<>{}]*[A-Za-z][^<>{}]*?)(?=<\/|\s*\{|\s+<)/g;
/* `t('a.b')`, `i18n.t("a.b")` or `<Trans i18nKey="a.b">` with a string, not a key enum member. */
const RAW_KEY_RE = /\bt\(\s*['"`]|\bi18nKey=(?:["']|\{\s*['"`])/g;
/* `message: 'Name must not be blank.'` in an object (a label map, an error, a notification). */
const LITERAL_TEXT_FIELD_RE = new RegExp(
  `(?:^|[\\s{,])(${TEXT_ATTRS.filter((a) => !a.includes('-')).join('|')}|text|errorMessage|[a-z]\\w*(?:Label|Title|Text|Message|Placeholder|Tooltip))\\s*:\\s*(['"\`])([A-Z][^'"\`]*\\s[^'"\`]*)\\2`,
  'g',
);

const toPosix = (path) => relative(ROOT, path).split(sep).join('/');

const findSourceRoots = () => {
  if (rootArgs.length) return rootArgs.map((root) => join(ROOT, root));
  const roots = [];
  if (existsSync(join(ROOT, 'src'))) roots.push(join(ROOT, 'src'));
  for (const group of ['apps', 'packages', 'libs']) {
    const dir = join(ROOT, group);
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir)) {
      const src = join(dir, entry, 'src');
      if (existsSync(src) && statSync(src).isDirectory()) roots.push(src);
    }
  }
  return roots;
};

/* The English messages file for a source root, if any. */
const findLocale = (root) => {
  if (localeOverride) return join(ROOT, localeOverride);
  const candidates = [
    join(root, 'i18n/en.json'),
    join(root, 'i18n/locales/en.json'),
    join(root, 'locales/en.json'),
    join(root, 'locales/en/translation.json'),
    join(dirname(root), 'public/locales/en/translation.json'),
  ];
  return candidates.find((file) => existsSync(file)) ?? null;
};

const walk = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (
        [
          'node_modules',
          'dist',
          'tests',
          '__tests__',
          'stories',
          'test',
        ].includes(entry)
      )
        continue;
      walk(full, out);
    } else if (
      /\.(tsx|ts)$/.test(entry) &&
      !/\.(spec|test|stories)\.[jt]sx?$/.test(entry) &&
      !entry.endsWith('.d.ts')
    ) {
      out.push(full);
    }
  }
  return out;
};

const changedFiles = () => {
  if (!base) return null;
  const run = (gitArgs) =>
    execFileSync('git', gitArgs, { encoding: 'utf8' }).split('\n');
  return new Set(
    [
      ...run(['diff', '--name-only', `${base}...HEAD`]),
      ...run(['diff', '--name-only', 'HEAD']),
      ...run(['ls-files', '--others', '--exclude-standard']),
    ]
      .filter(Boolean)
      .map((file) => join(ROOT, file)),
  );
};

/* Blanks comments but keeps their newlines, so line numbers stay exact. */
const stripComments = (text) =>
  text.replace(
    /\/\*[\s\S]*?\*\/|(^|[^:'"`])\/\/[^\n]*/g,
    (c, prefix = '') => prefix + c.slice(prefix.length).replace(/[^\n]/g, ' '),
  );

/* Text a person reads: has a letter, is not an identifier, path, class list or entity. */
const isProse = (raw) => {
  const text = raw.trim();
  if (!/[A-Za-z]/.test(text)) return false;
  if (/^&[a-z]+;$/.test(text)) return false;
  if (/^[\w.-]+$/.test(text) && !/^[A-Z][a-z]+$/.test(text)) return false;
  /* Code fragments: template literals, interpolation, operators, calls. */
  if (/[=;()[\]`$"|]|^\s*[.:,&?]/.test(text)) return false;
  if (/^[a-z]+(-[a-z0-9]+)+(\s+[a-z]+(-[a-z0-9]+)*)*$/.test(text)) return false;
  return true;
};

/* A line holding only prose between JSX lines (multi-line text children). */
const isStandaloneJsxText = (lines, index) => {
  const text = lines[index].trim();
  if (!/^[A-Z][^{}<>=;`'"]*[A-Za-z.!?:…)]$/.test(text) || !/\s/.test(text))
    return false;
  const previous = lines
    .slice(0, index)
    .reverse()
    .find((line) => line.trim() !== '');
  const next = lines.slice(index + 1).find((line) => line.trim() !== '');
  return (
    previous != null &&
    /(>|\})\s*$/.test(previous) &&
    next != null &&
    /^\s*(<|\{)/.test(next)
  );
};

const scanFile = (file, text, findings) => {
  const lines = stripComments(text).split('\n');
  const push = (line, signal, detail) =>
    findings.push({ file, line, signal, detail: detail.trim().slice(0, 80) });

  lines.forEach((lineText, index) => {
    const line = index + 1;
    const isTsx = file.endsWith('.tsx');

    for (const match of lineText.matchAll(RAW_KEY_RE)) {
      push(line, 'raw-translation-key', lineText.slice(match.index));
    }
    for (const match of lineText.matchAll(LITERAL_TEXT_FIELD_RE)) {
      if (!match[3].includes('${')) {
        push(line, 'literal-text-field', `${match[1]}: '${match[3]}'`);
      }
    }
    if (!isTsx) return;

    for (const match of lineText.matchAll(LITERAL_ATTR_RE)) {
      const value = match[2] ?? match[4];
      /* A template built from props (`${labels.x} ${n}`) is not a literal. */
      if (!value.includes('${')) {
        push(line, 'literal-text-attr', `${match[1]}="${value}"`);
      }
    }
    for (const match of lineText.matchAll(JSX_STRING_CHILD_RE)) {
      if (isProse(match[2])) push(line, 'jsx-literal-text', match[2]);
    }
    /* Skip TS type positions (`FC<Props>`, `Record<A, B>`), which share `<…>`. */
    if (
      !/^\s*(import|export\s+(type|interface)|type\s|interface\s)/.test(
        lineText,
      )
    ) {
      for (const match of lineText.matchAll(JSX_INLINE_TEXT_RE)) {
        /* Inside a quoted string (`'Version {version} is …'`), not JSX. */
        const quotesBefore = (
          lineText.slice(0, match.index).match(/['"`]/g) ?? []
        ).length;
        if (quotesBefore % 2 === 1) continue;
        if (isProse(match[1]) && /\s|^[A-Z]/.test(match[1].trim())) {
          push(line, 'jsx-literal-text', match[1]);
        }
      }
    }
    if (isStandaloneJsxText(lines, index)) {
      push(line, 'jsx-literal-text', lineText);
    }
  });
};

const flattenMessages = (obj, prefix = '', out = {}) => {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object') {
      flattenMessages(value, path, out);
    } else {
      out[path] = value;
    }
  }
  return out;
};

/* i18next plural forms of one key (`x_one` / `x_other`) share text by design. */
const pluralBase = (key) => key.replace(/_(zero|one|two|few|many|other)$/, '');

/* The same English text under two keys. With --base, only groups with a key
   the branch added — old duplicates do not block a review. */
const scanDuplicateMessages = (localeFile, findings) => {
  const text = readFileSync(localeFile, 'utf8');
  const messages = flattenMessages(JSON.parse(text));
  let baseKeys = null;
  if (base) {
    try {
      const baseText = execFileSync(
        'git',
        ['show', `${base}:${toPosix(localeFile)}`],
        { encoding: 'utf8' },
      );
      baseKeys = new Set(Object.keys(flattenMessages(JSON.parse(baseText))));
    } catch {
      baseKeys = new Set();
    }
  }
  const byText = new Map();
  for (const [key, value] of Object.entries(messages)) {
    byText.set(value, [...(byText.get(value) ?? []), key]);
  }
  for (const [value, keys] of byText) {
    const distinct = [...new Set(keys.map(pluralBase))];
    if (distinct.length < 2) continue;
    if (baseKeys && keys.every((key) => baseKeys.has(key))) continue;
    const line =
      text.split('\n').findIndex((l) => l.includes(JSON.stringify(value))) + 1;
    findings.push({
      file: localeFile,
      line,
      signal: 'duplicate-translation-value',
      detail: `${JSON.stringify(value)}: ${distinct.join(', ')}`,
    });
  }
};

const roots = findSourceRoots();
if (roots.length === 0) {
  console.error(
    'No source root found. Run from the project root, or pass roots such as `src`.',
  );
  process.exit(1);
}

const onlyFiles = changedFiles();
const report = [];
const notes = [];
const scannedLocales = new Set();

for (const root of roots) {
  const scope = toPosix(root);
  const findings = [];
  for (const file of walk(root)) {
    if (onlyFiles && !onlyFiles.has(file)) continue;
    scanFile(file, readFileSync(file, 'utf8'), findings);
  }
  const localeFile = findLocale(root);
  if (!localeFile) {
    notes.push(`${scope}: no English messages file found; pass --locale`);
  } else if (!scannedLocales.has(localeFile)) {
    scannedLocales.add(localeFile);
    scanDuplicateMessages(localeFile, findings);
  }
  for (const finding of findings) {
    report.push({ scope, ...finding, file: toPosix(finding.file) });
  }
}

if (isJson) {
  console.log(JSON.stringify({ findings: report, notes }, null, 2));
} else {
  for (const note of notes) console.log(`! ${note}`);
  if (report.length === 0) {
    console.log('No candidates.');
  } else {
    const bySignal = new Map();
    for (const f of report) {
      bySignal.set(f.signal, [...(bySignal.get(f.signal) ?? []), f]);
    }
    for (const [signal, items] of bySignal) {
      console.log(`\n## ${signal} (${items.length})`);
      for (const f of items) console.log(`${f.file}:${f.line}  ${f.detail}`);
    }
    const perScope = report.reduce(
      (acc, f) => ({ ...acc, [f.scope]: (acc[f.scope] ?? 0) + 1 }),
      {},
    );
    console.log('\n## per source root');
    for (const [scope, count] of Object.entries(perScope).sort(
      (a, b) => b[1] - a[1],
    )) {
      console.log(`${String(count).padStart(4)}  ${scope}`);
    }
  }
}
