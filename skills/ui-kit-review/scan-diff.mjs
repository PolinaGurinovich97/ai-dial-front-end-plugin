#!/usr/bin/env node
/*
 * Lists added diff lines that look like a UI-kit adoption case, grouped by
 * signal. It only finds candidates — every hit still has to be read in
 * context and checked against the kit API (see SKILL.md).
 *
 * Adapted from ai-dial-chat's .claude/skills/ui-kit-review. Run it from the
 * project root (where node_modules/@epam/ai-dial-ui-kit is installed):
 *
 *   node <skill-dir>/scan-diff.mjs              # uncommitted changes, untracked files included
 *   node <skill-dir>/scan-diff.mjs --base origin/main
 *   node <skill-dir>/scan-diff.mjs --pr 1234    # needs `gh`
 *   node <skill-dir>/scan-diff.mjs --all        # every tracked file at HEAD
 *   node <skill-dir>/scan-diff.mjs --diff-file review.patch   # a saved MR/PR patch; `-` reads stdin
 *   node <skill-dir>/scan-diff.mjs --exempt-typography '^src/pages/NotFound/'
 *
 * Reviewed files: .ts/.tsx/.css/.scss under any `src/` directory. Tests, mocks
 * and stories produce only test-specific candidates, never typography ones.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const KIT_CSS = 'node_modules/@epam/ai-dial-ui-kit/dist/index.css';

/* Legacy `Dial*` names that are not superseded components: data types, enums
   and the 1.0 components that still have no 2.0 replacement. */
const LEGACY_ALLOWLIST = new Set([
  'DialItemType',
  'DialFile',
  'DialFileNodeType',
  'DialPagination',
  'DialFileName',
  'DialInputPopup',
  /* File-manager data types. */
  'DialCopiedItem',
  'DialDeletedItem',
  'DialUploadFileItem',
  'DialFilePermission',
]);

/* Files whose custom typography is an accepted, documented exception in this
   project, given as `--exempt-typography <regex>` (repeatable). */
const TYPOGRAPHY_EXEMPT_PATHS = [];

const SOURCE = 'source';
const SPEC = 'spec';

const SIGNALS = [
  {
    id: 'legacy-dial-component',
    scope: SOURCE,
    /* A JSX tag (not a `Promise<DialX>` generic) or a bare name inside a
       multi-line import list. */
    re: /(?:^|[\s({])<(Dial[A-Z]\w*)[\s/>]|^\s*(Dial[A-Z]\w*),?\s*$/,
    hint: '1.0 kit component — confirm a 2.0 replacement via MCP (searchEntity shows "Use instead")',
    /* Generated API DTOs (`DialToolsetDto`) are not 1.0 components. */
    skip: (line, match) => {
      const name = match[1] ?? match[2];
      return (
        LEGACY_ALLOWLIST.has(name) ||
        /Dto$/.test(name) ||
        /DialFileManager|DialFoldersTree/.test(line)
      );
    },
  },
  {
    id: 'error-text-markup',
    scope: SOURCE,
    re: /dial-(tiny|caption)-text[^'"`]*\btext-error\b|\btext-error\b[^'"`]*dial-(tiny|caption)-text/,
    hint: 'hand-rolled ErrorText (`dial-tiny-text text-error`)',
  },
  {
    id: 'caption-text-markup',
    scope: SOURCE,
    re: /dial-tiny-text[^'"`]*\btext-secondary\b|\btext-secondary\b[^'"`]*dial-tiny-text/,
    hint: 'hand-rolled CaptionText (`dial-tiny-text text-secondary`) — skip if a *ClassName prop default',
  },
  {
    id: 'error-text-wiring',
    scope: SOURCE,
    re: /<(ErrorText|CaptionText)\b/,
    hint: 'no live-region role since kit 0.16 — needs id + aria-describedby, or a pre-mounted alert/status region',
    /* `announce` renders the kit's always-mounted LiveRegion around the text,
       and usually sits on a later line of the tag. */
    skip: (line, match, tag) => /\bannounce=/.test(tag),
  },
  {
    id: 'alert-role-assumption',
    scope: SPEC,
    re: /getByRole\(\s*['"]alert['"]|role:\s*['"]alert['"]/,
    hint: 'test may assume ErrorText/CaptionText renders role="alert"',
  },
  {
    id: 'live-region',
    scope: SOURCE,
    re: /role=["'](alert|status)["']|aria-live=/,
    hint: 'conditionally mounted live regions announce unreliably; check it is mounted before its text',
  },
  {
    id: 'raw-control',
    scope: SOURCE,
    re: /<(button|select|textarea|mark)\b|<input\b[^>]*type=["'](checkbox|radio|range)["']/,
    hint: 'raw control — Button/IconButton/LinkButton, Select, Textarea, Checkbox, Radio, Slider, Highlight',
  },
  {
    id: 'hand-rolled-table',
    scope: SOURCE,
    re: /<table\b|aria-sort=|role=["'](grid|table|columnheader)["']/,
    hint: 'native or ARIA table — Grid (sorting, empty state, GridAppearance.Chat); a static read-only table may stay native',
  },
  {
    id: 'loading-placeholder',
    scope: SOURCE,
    re: /\banimate-(spin|pulse)\b/,
    hint: 'Spinner / Skeleton',
  },
  {
    id: 'hand-rolled-popover',
    scope: SOURCE,
    /* Document/window listeners only: `getBoundingClientRect` is nearly always
       measurement (virtualization, scroll, celebration animation) and buried
       every real hit in a whole-repo audit. */
    re: /(?:document|window)\.addEventListener\(\s*['"](pointerdown|mousedown|keydown)['"]/,
    hint: 'outside-click / Escape / manual positioning — Dropdown (renderOverlay), Popup, InteractiveTooltip',
  },
  {
    id: 'widget-role',
    scope: SOURCE,
    re: /role=["'](tablist|tab|tooltip|switch|progressbar|meter|dialog|menu)["']/,
    hint: 'widget role on custom markup — Tabs, Tooltip, Switch, ProgressBar, Popup, Dropdown',
  },
  {
    id: 'inline-width-bar',
    scope: SOURCE,
    re: /style=\{\{\s*width:\s*`?\$?\{?[^}]*%/,
    hint: 'track/fill bar — ProgressBar (role is fixed to progressbar)',
  },
  {
    id: 'state-screen-layout',
    scope: SOURCE,
    re: /size-full[^'"`]*items-center[^'"`]*justify-center|justify-center[^'"`]*size-full/,
    hint: 'centred full-area state — StateScreen (full screen only) or NoDataContent / ErrorMessageNotification',
  },
  {
    id: 'notification-markup',
    scope: SOURCE,
    re: /rounded-xl[^'"`]*bg-layer-sunken[^'"`]*p-3|Icon(AlertTriangle|AlertCircle|InfoCircle)Filled/,
    hint: 'section-message look-alike — Notification / *MessageNotification',
  },
];

/* Typography must come from the kit's `dial-*-text` scale only. A value read
   through `var(--…)` is the caller-driven CSS-var channel and is left to the
   reviewer. */
const CUSTOM_TYPOGRAPHY_SIGNALS = [
  {
    id: 'custom-typography-class',
    test: (path) => /\.tsx?$/.test(path),
    re: /(?:^|[\s'"`:])((?:[a-z-]+:)*(?:text-(?:xs|sm|base|lg|[2-9]?xl|\[[\d.]+(?:px|rem|em)\])|font-(?:mono|serif|sans|thin|extralight|light|normal|medium|semibold|bold|extrabold|black|\[\d+\])|leading-[\w[\].-]+|tracking-[\w[\].-]+))(?=$|[\s'"`!])/,
    hint: 'Tailwind size/weight/family/leading/tracking utility — use a kit `dial-*-text` class (`font-mono` → `dial-code-text`) (getEntityDetails("typography"))',
  },
  {
    id: 'custom-typography-style',
    test: (path) => /\.tsx?$/.test(path),
    /* A value, not a `fontFamily: string` field of a *Typography interface. */
    re: /\b(fontSize|lineHeight|fontWeight|fontFamily|letterSpacing)\s*:(?!\s*(?:string|number)\b)/,
    hint: 'inline typography style — use a kit `dial-*-text` class',
  },
  {
    id: 'custom-typography-css',
    test: (path) => /\.s?css$/.test(path),
    re: /^\s*(font-size|line-height|font-weight|letter-spacing|font-family|font)\s*:(?![^;]*var\(--)/,
    hint: 'typography declared in a stylesheet — only em-relative pseudo-element glyphs may do this, with a comment',
  },
  {
    id: 'redefined-kit-typography',
    test: (path) => /\.s?css$/.test(path),
    re: /\.dial-[a-z0-9-]+-text\b[^{]*\{/,
    hint: 'a local `.dial-*-text` rule shadows the kit scale and drifts on upgrade',
  },
  {
    id: 'typography-important',
    test: (path) => /\.s?css$/.test(path),
    re: /(font-size|line-height|font-weight|letter-spacing)\s*:[^;]*!important/,
    hint: '`!important` on typography overrides the class the caller passed',
  },
  {
    id: 'lead-text-double-case',
    test: (path) => /\.tsx?$/.test(path),
    re: /dial-[a-z]+-lead[a-z-]*-text[^'"`]*\b(uppercase|tracking-)|\b(uppercase|tracking-[\w[\].-]+)[^'"`]*dial-[a-z]+-lead[a-z-]*-text|-lead[a-z-]*-text[^\n]*\.toUpperCase\(/,
    hint: '`*-lead-*` classes uppercase and track themselves — drop `uppercase`/`tracking-*`/`.toUpperCase()`',
  },
];

const readKitTypography = () => {
  if (!existsSync(KIT_CSS)) {
    return null;
  }
  const css = readFileSync(KIT_CSS, 'utf8');
  return new Set(
    [...css.matchAll(/\.(dial-[a-z0-9-]+-text)\b/g)].map((m) => m[1]),
  );
};

const HELP = `Usage: node <skill-dir>/scan-diff.mjs [--base <ref> | --pr <n> | --diff-file <path> | --all] [--exempt-typography <regex>]...

Diff sources (at most one):
  default               Uncommitted changes against HEAD, untracked files included.
  --base <ref>          Committed branch changes: git diff <ref>...HEAD; ignores local edits.
  --pr <n>              A GitHub pull request's diff (needs \`gh\`).
  --diff-file <path>    A saved unified patch, for example a GitLab merge request; - reads stdin.
  --all                 Every tracked line at HEAD (a whole-app audit).

  --exempt-typography <regex>   Paths with a documented typography exception (repeatable).
  --help                        Show this help without reading a repository or the kit.

Only src/**/*.{ts,tsx,css,scss} added lines are scanned. Hits are review
candidates, not verified findings. Missing kit CSS skips only the
typography-name check; the other signals still run.
`;

const SOURCE_OPTIONS = { '--base': 'base', '--pr': 'pr', '--diff-file': 'diffFile' };

const parseArgs = (argv) => {
  const args = { base: null, pr: null, diffFile: null, all: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const option = argv[i];
    if (option === '--help') {
      args.help = true;
      continue;
    }
    if (option === '--all') {
      args.all = true;
      continue;
    }
    const value = argv[i + 1];
    const takesStdin = option === '--diff-file' && value === '-';
    if (!(option in SOURCE_OPTIONS) && option !== '--exempt-typography') {
      throw new Error(`Unknown option: ${option}. Use --help.`);
    }
    if (!value || (value.startsWith('-') && !takesStdin)) {
      throw new Error(`${option} requires a value. Use --help.`);
    }
    i += 1;
    if (option === '--exempt-typography') {
      TYPOGRAPHY_EXEMPT_PATHS.push(new RegExp(value));
      continue;
    }
    const key = SOURCE_OPTIONS[option];
    if (args[key] != null) throw new Error(`${option} may be given only once.`);
    args[key] = value;
  }
  const sources = [args.base, args.pr, args.diffFile, args.all || null];
  if (sources.filter((source) => source != null).length > 1) {
    throw new Error('--base, --pr, --diff-file and --all cannot be combined.');
  }
  return args;
};

const readDiff = ({ base, pr, diffFile, all }) => {
  if (diffFile != null) {
    return readFileSync(diffFile === '-' ? 0 : diffFile, 'utf8');
  }
  const options = {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'pipe'],
  };
  /* External diff drivers and textconv filters would change the patch format. */
  const gitDiff = (...range) =>
    execFileSync(
      'git',
      ['diff', '--no-ext-diff', '--no-textconv', '--no-color', '--unified=0', ...range, '--'],
      options,
    );
  if (all) {
    /* HEAD against the empty tree reports every tracked line as added. */
    const emptyTree = execFileSync(
      'git',
      ['hash-object', '-t', 'tree', '--stdin'],
      { ...options, input: '' },
    ).trim();
    return gitDiff(emptyTree, 'HEAD');
  }
  if (pr) {
    return execFileSync('gh', ['pr', 'diff', pr], options);
  }
  if (base) {
    return gitDiff(`${base}...HEAD`);
  }
  /* `git diff HEAD` does not list new files that were never added, which is
     where a new component usually is: report their whole content as added. */
  const untracked = execFileSync(
    'git',
    ['ls-files', '--others', '--exclude-standard'],
    options,
  )
    .split('\n')
    .filter((path) => path && isReviewedFile(path));
  const untrackedDiff = untracked
    .map((path) => {
      const lines = readFileSync(path, 'utf8').split('\n');
      return [
        `+++ b/${path}`,
        `@@ -0,0 +1,${lines.length} @@`,
        ...lines.map((line) => `+${line}`),
      ].join('\n');
    })
    .join('\n');
  return `${gitDiff('HEAD')}\n${untrackedDiff}`;
};

function isReviewedFile(path) {
  return (
    /(^|\/)src\/.*\.(tsx?|s?css)$/.test(path) &&
    !/(^|\/)(dist|out-tsc|node_modules|coverage)\//.test(path)
  );
}

const isSpecFile = (path) =>
  /\/(tests|__tests__|mocks|__mocks__|stories)\/|\.(spec|test|stories)\./.test(
    path,
  );

const isCommentLine = (text) => /^\s*(\/\/|\/\*|\*|\{\/\*)/.test(text);

/** Yields `{ path, line, text }` for every added line of a reviewed file. */
const addedLines = function* (diff) {
  let path = null;
  let line = 0;
  for (const raw of diff.split('\n')) {
    if (raw.startsWith('+++ ')) {
      const target = raw.slice(4).replace(/^b\//, '');
      path = target === '/dev/null' ? null : target;
      continue;
    }
    const hunk = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      line = Number(hunk[1]);
      continue;
    }
    if (path == null || !isReviewedFile(path)) continue;
    if (raw.startsWith('+')) {
      yield { path, line, text: raw.slice(1) };
      line += 1;
    } else if (!raw.startsWith('-') && !raw.startsWith('\\')) {
      line += 1;
    }
  }
};

/** Joins an added line with the consecutive added lines after it, up to the end of its JSX tag. */
const jsxTagText = (lines, index) => {
  const { path, line } = lines[index];
  let text = '';
  for (let i = index; i < lines.length && i < index + 12; i += 1) {
    const next = lines[i];
    if (next.path !== path || next.line !== line + (i - index)) break;
    text += `${next.text}\n`;
    if (/\/?>\s*$/.test(next.text)) break;
  }
  return text;
};

const scan = (diff, typography) => {
  const hits = new Map();
  const add = (id, hint, entry) => {
    if (!hits.has(id)) hits.set(id, { hint, entries: [] });
    hits.get(id).entries.push(entry);
  };

  const lines = [...addedLines(diff)];
  for (const [index, { path, line, text }] of lines.entries()) {
    if (isCommentLine(text)) continue;
    const isSpec = isSpecFile(path);
    const entry = `${path}:${line}  ${text.trim().slice(0, 140)}`;

    const nearby = (from, to) =>
      lines
        .slice(Math.max(0, index + from), index + to)
        .filter((other) => other.path === path)
        .map((other) => other.text)
        .join('\n');

    /* A literal fake-timer advance in a spec that also deals with a skeleton:
       the delay and minimum duration are kit constants, never numbers. */
    if (
      isSpec &&
      /advanceTimersByTime(?:Async)?\(\s*(?!1\s*\))\d/.test(text) &&
      /skeleton/i.test(nearby(-40, 40))
    ) {
      add(
        'hardcoded-skeleton-timing',
        'literal timer value in a skeleton test — import SKELETON_DELAY_MS / SKELETON_MIN_DURATION_MS from the kit',
        entry,
      );
    }

    /* A timer next to loading state is usually a hand-rolled skeleton delay. */
    if (
      !isSpec &&
      /\bsetTimeout\(/.test(text) &&
      /skeleton|\bis(?:Loading|Fetching|Pending)\b/i.test(nearby(-8, 8))
    ) {
      add(
        'hand-rolled-loading-timer',
        'setTimeout beside loading state — use useSkeletonTiming for the show delay and minimum display time',
        entry,
      );
    }

    for (const signal of SIGNALS) {
      if ((signal.scope === SPEC) !== isSpec) continue;
      const match = text.match(signal.re);
      if (match && !signal.skip?.(text, match, jsxTagText(lines, index))) {
        add(signal.id, signal.hint, entry);
      }
    }

    if (isSpec) continue;

    const typographySignals = TYPOGRAPHY_EXEMPT_PATHS.some((re) =>
      re.test(path),
    )
      ? []
      : CUSTOM_TYPOGRAPHY_SIGNALS;
    for (const signal of typographySignals) {
      const match = signal.test(path) && text.match(signal.re);
      if (match) {
        add(
          signal.id,
          signal.hint,
          match[1] ? `${entry}  [${match[1]}]` : entry,
        );
      }
    }

    if (/\brenderOverlay=/.test(text) && !/overlayRole=/.test(nearby(-25, 5))) {
      add(
        'dropdown-overlay-role',
        'renderOverlay without overlayRole — the overlay is role="menu"; set DropdownOverlayRole.Dialog (+ overlayAriaLabel) or None unless it holds only menu items',
        entry,
      );
    }

    if (
      /<Spinner\b/.test(text) &&
      !/ariaLabel=|aria-hidden/.test(jsxTagText(lines, index)) &&
      !/aria-hidden/.test(nearby(-2, 0))
    ) {
      add(
        'spinner-name',
        'Spinner without ariaLabel announces English "Loading" — pass a translated ariaLabel, or wrap it in <span aria-hidden> inside an already named element',
        entry,
      );
    }

    if (
      /<Icon[A-Z]\w*/.test(text) &&
      !/<Icon\w*Filled\b/.test(text) &&
      text.includes('/>') &&
      !/stroke=|\.\.\.BASE_/.test(text)
    ) {
      add(
        'icon-stroke',
        'Tabler icon without stroke={DIAL_KIT_ICON_STROKE} (filled glyphs and 48px+ empty-state art are exempt)',
        entry,
      );
    }

    if (typography) {
      for (const [, name] of text.matchAll(/\b(dial-[a-z0-9-]+-text)\b/g)) {
        if (!name.startsWith('dial-kit-') && !typography.has(name)) {
          add(
            'unknown-typography',
            'not a class in the installed kit CSS — it compiles to nothing (unless it is a lib-owned public class)',
            `${entry}  [${name}]`,
          );
        }
      }
    }
  }
  return { hits, reviewedLines: lines.length };
};

const main = () => {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(HELP);
    return;
  }
  const diff = readDiff(args);
  const typography = readKitTypography();
  const { hits, reviewedLines } = scan(diff, typography);

  if (typography == null) {
    console.log(
      `! ${KIT_CSS} not found — the typography-name check (unknown-typography) is skipped; the other signals still run.\n`,
    );
  }
  if (reviewedLines === 0) {
    console.log(
      '! No added src/**/*.{ts,tsx,css,scss} lines to scan — this run covers no source.',
    );
    return;
  }
  if (hits.size === 0) {
    console.log('No UI-kit signals in the added lines.');
    return;
  }
  for (const [id, { hint, entries }] of hits) {
    console.log(`## ${id} (${entries.length}) — ${hint}`);
    for (const entry of entries) console.log(`  ${entry}`);
    console.log('');
  }
};

try {
  main();
} catch (error) {
  console.error(`UI-kit scan failed: ${error.message}`);
  process.exitCode = 1;
}
