#!/usr/bin/env node
/*
 * Renders an application's pages to PNG files for a page design or a
 * before/after comparison. It serves the UI of a checkout with that checkout's
 * own Vite and answers its API requests from the application's stub, so
 * nothing reaches a BFF, Core or an identity provider; requests to any other
 * origin are blocked. Every name, date and text in the pictures comes from the
 * stub.
 *
 *   node <skill>/scripts/render-pages.mjs --ui <checkout with npm ci done> \
 *     --out <folder> [--pages start,edit] [--themes light,dark] \
 *     [--widths 1440,390] [--sheet] [--list] [--app <file>] \
 *     [--playwright <folder>] [--log] [app options]
 *
 * The page set is scripts/apps/<package name of the checkout>.mjs, or --app.
 * The checkout is served by its own Vite, unless the page set starts another
 * server (`serve`), as a documentation site built with Rspress does.
 * `--list --ui <checkout>` prints its pages and options. The contract of a page
 * set is in references/page-designs.md ("Add an application").
 *
 * playwright-core comes from the checkout, then --playwright, then the
 * directory the script runs in. Its Chromium build
 * is installed once with `npx playwright-core install chromium-headless-shell`
 * from where it was found.
 *
 * Exit codes: 0 every page rendered cleanly; 1 a page failed, called something
 * the stub does not answer, threw or scrolls sideways; 2 wrong use, or the
 * checkout's installed UI kit differs from its lockfile.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer as createNetServer } from 'node:net';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const COMMON = {
  ui: { type: 'string' },
  out: { type: 'string' },
  app: { type: 'string' },
  pages: { type: 'string', default: '' },
  themes: { type: 'string', default: 'light' },
  widths: { type: 'string', default: '1440' },
  sheet: { type: 'boolean', default: false },
  list: { type: 'boolean', default: false },
  log: { type: 'boolean', default: false },
  playwright: { type: 'string' },
};
const DESKTOP = 1440;
const KIT = '@epam/ai-dial-ui-kit';
const here = dirname(fileURLToPath(import.meta.url));

const fail = (message) => {
  console.error(message);
  process.exit(2);
};
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

/* ---- the application ---- */

/* First pass: only what finds the page set, which may add its own options. */
const { values: first } = parseArgs({ options: COMMON, strict: false });
if (!first.ui) fail('--ui <checkout> is required.');
const ui = resolve(first.ui);
if (!existsSync(join(ui, 'package.json'))) fail(`${ui} has no package.json.`);
const packageName = readJson(join(ui, 'package.json')).name;
const appFile = first.app
  ? resolve(first.app)
  : join(here, 'apps', `${packageName}.mjs`);
if (!existsSync(appFile)) {
  fail(
    `There is no page set for ${packageName}. Write one into the plan folder (design/page-set.mjs) as references/page-designs.md describes ("Add an application") and pass it with --app.`,
  );
}
const app = await import(pathToFileURL(appFile).href);
const clash = Object.keys(app.options ?? {}).filter((name) => name in COMMON);
if (clash.length > 0) {
  fail(
    `${basename(appFile)} redefines options of the script: ${clash.join(', ')}. Rename them.`,
  );
}
let args;
try {
  ({ values: args } = parseArgs({
    options: { ...COMMON, ...(app.options ?? {}) },
  }));
} catch (error) {
  fail(`${error.message} See the header of render-pages.mjs and --list.`);
}

/* A mistyped list fails here, not as a NaN viewport inside the browser. */
const list = (value) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
const THEMES = ['light', 'dark'];
const themes = list(args.themes);
const badThemes = themes.filter((theme) => !THEMES.includes(theme));
if (themes.length === 0 || badThemes.length > 0) {
  fail(
    `--themes takes ${THEMES.join(' and ')}, separated by commas${badThemes.length > 0 ? `, not ${badThemes.join(', ')}` : ''}.`,
  );
}
const widths = list(args.widths).map(Number);
const badWidths = list(args.widths).filter(
  (width) =>
    !/^\d+$/.test(width) || Number(width) < 240 || Number(width) > 7680,
);
if (widths.length === 0 || badWidths.length > 0) {
  fail(
    `--widths takes viewport widths in pixels from 240 to 7680, separated by commas${badWidths.length > 0 ? `, not ${badWidths.join(', ')}` : ''}.`,
  );
}

const resolveFrom = (base, id) => {
  try {
    return createRequire(join(base, 'index.js')).resolve(id);
  } catch {
    return undefined;
  }
};
/* `require.resolve` finds a package's CommonJS entry, whose exports are the default one. */
const load = async (path) => {
  const loaded = await import(pathToFileURL(path).href);
  return loaded.default ?? loaded;
};
const importFromUi = async (id) => {
  const path = resolveFrom(ui, id);
  if (!path) fail(`${id} is not installed in ${ui}. Run npm ci there.`);
  return load(path);
};

/* Answers for the stub. */
const json = (body, status = 200, headers = {}) => ({
  status,
  contentType: 'application/json',
  headers,
  body: JSON.stringify(body),
});
const text = (body, contentType = 'text/plain', status = 200) => ({
  status,
  contentType,
  body,
});
const notFound = () => json({ statusCode: 404, message: 'Not found' }, 404);

const definition = await app.default({
  ui,
  args,
  json,
  text,
  notFound,
  importFromUi,
});
const pages = definition.pages;
const PAGE_NAMES = Object.keys(pages);

if (args.list) {
  console.log(PAGE_NAMES.join('\n'));
  const extra = Object.entries(app.options ?? {});
  if (extra.length > 0) {
    console.log(
      `\nOptions of ${basename(appFile)}:\n${extra
        .map(([name, { default: value }]) => `  --${name} (default: ${value})`)
        .join('\n')}`,
    );
  }
  process.exit(0);
}
if (!args.out) fail('--out <folder> is required.');
const names = args.pages ? list(args.pages) : PAGE_NAMES;
const unknown = names.filter((name) => !PAGE_NAMES.includes(name));
if (unknown.length > 0) {
  fail(`Unknown pages: ${unknown.join(', ')}. See --list.`);
}

/* The kit decides how a page looks: a stale install renders another design. */
const lockFile = join(ui, 'package-lock.json');
const locked = existsSync(lockFile)
  ? readJson(lockFile).packages?.[`node_modules/${KIT}`]?.version
  : undefined;
const kitFile = join(ui, 'node_modules', KIT, 'package.json');
const installed = existsSync(kitFile) ? readJson(kitFile).version : undefined;
if (locked && installed !== locked) {
  fail(
    `The checkout locks ${KIT} ${locked}, but ${installed ?? 'none'} is installed. Run npm ci in ${ui}.`,
  );
}

/* ---- stub ---- */

const problems = [];

/* "METHOD /path" keys; `*` matches one path segment and `**` the rest. */
const matcher = (routes) => {
  const exact = new Map();
  const patterns = [];
  for (const [key, handler] of Object.entries(routes)) {
    const [method, path] = key.split(' ');
    if (!path.includes('*')) {
      exact.set(key, handler);
      continue;
    }
    const source = path
      .split('/')
      .map((part) =>
        part === '**'
          ? '.*'
          : part === '*'
            ? '[^/]+'
            : part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'),
      )
      .join('/');
    patterns.push({ method, pattern: new RegExp(`^${source}$`), handler });
  }
  return (method, path) =>
    exact.get(`${method} ${path}`) ??
    patterns.find((item) => item.method === method && item.pattern.test(path))
      ?.handler;
};

const isApi = definition.isApi ?? ((url) => url.pathname.startsWith('/api/'));

/* `--log` prints every request the stub sees, to find what a page asks for. */
const stub = (state, where, sink) => {
  const find = matcher(definition.routes(state));
  return async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const handler = find(request.method(), url.pathname);
    if (args.log && sink === problems) {
      console.log(
        `${where}: ${request.method()} ${url.pathname}${url.search}${handler ? '' : '  (no stub)'}`,
      );
    }
    if (!handler) {
      sink.push(`${where}: no stub for ${request.method()} ${url.pathname}`);
      return route.fulfill(notFound());
    }
    return route.fulfill(await handler(url, request, state));
  };
};

/* ---- rendering ---- */

const out = resolve(args.out);
mkdirSync(out, { recursive: true });
Object.assign(process.env, definition.env ?? {});
/* Not every application depends on Playwright; any copy can drive the browser. */
const playwrightFrom = [
  ui,
  args.playwright && resolve(args.playwright),
  process.cwd(),
].filter(Boolean);
const playwright = playwrightFrom
  .map((base) => resolveFrom(base, 'playwright-core'))
  .find(Boolean);
if (!playwright) {
  fail(
    `playwright-core is in none of ${playwrightFrom.join(', ')}. Install it outside the checkout (npm install --prefix <folder> --no-save --ignore-scripts playwright-core) and pass --playwright <folder>, or run the script from a checkout that has it.`,
  );
}
const { chromium } = await load(playwright);
const freePort = () =>
  new Promise((done, failed) => {
    const probe = createNetServer();
    probe.once('error', failed);
    probe.listen(0, () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });

/* Starts a server command in its own process group and waits until it answers. */
const spawnServer = async ({
  command,
  args: commandArgs = [],
  port,
  cwd = ui,
  env = {},
  path = '/',
  timeout = 120_000,
}) => {
  const child = spawn(command, commandArgs, {
    cwd,
    env: { ...process.env, ...env },
    detached: true,
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let output = '';
  child.stderr.on('data', (chunk) => {
    output = (output + chunk).slice(-2000);
  });
  const stop = () => {
    try {
      process.kill(-child.pid);
    } catch {
      /* already gone */
    }
  };
  const origin = `http://localhost:${port}`;
  const deadline = Date.now() + timeout;
  for (;;) {
    if (child.exitCode !== null) {
      fail(`${command} exited with ${child.exitCode}:\n${output}`);
    }
    const answered = await fetch(new URL(path, origin)).then(
      (response) => response.status < 500,
      () => false,
    );
    if (answered) return { origin, close: stop };
    if (Date.now() > deadline) {
      stop();
      fail(`${command} did not answer on ${origin}:\n${output}`);
    }
    await new Promise((done) => setTimeout(done, 500));
  }
};

const startVite = async () => {
  const { createServer } = await importFromUi('vite');
  const configFile = join(ui, definition.vite ?? 'vite.config.ts');
  const vite = await createServer({
    configFile,
    root: dirname(configFile),
    server: { port: 4670, strictPort: false, open: false },
    logLevel: 'error',
  });
  await vite.listen();
  return { origin: vite.resolvedUrls?.local?.[0], close: () => vite.close() };
};

const server = definition.serve
  ? await (async () => {
      const port = await freePort();
      return definition.serve({
        ui,
        port,
        spawnServer: (options) => spawnServer({ port, ...options }),
      });
    })()
  : await startVite();
const origin = server.origin;
const local = new URL(origin).origin;
const browser = await chromium.launch().catch(async (error) => {
  await server.close();
  fail(
    `Chromium did not start: ${error.message.split('\n')[0]}\nInstall the build this playwright-core expects (npx playwright-core install chromium-headless-shell, run from ${dirname(dirname(playwright))}), or pass --playwright with a copy whose build is installed.`,
  );
});
const files = [];

const settle = async (page) => {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
};

const themeKey = definition.themeStorageKey ?? 'theme';

/* A warm-up visit is not recorded: it gives a fresh Vite server time to compile. */
const render = async (name, theme, width, { warmUp = false } = {}) => {
  const sink = warmUp ? [] : problems;
  const phone = width < 600;
  const suffix = width === DESKTOP ? '' : phone ? '-phone' : `-${width}`;
  const where = `${name}-${theme}${suffix}`;
  const { url, set, act, prime = definition.prime } = pages[name];
  const context = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    colorScheme: theme,
    locale: 'en-US',
    timezoneId: 'UTC',
    /* Animations driven by scripts end at once, so the pictures repeat. */
    reducedMotion: 'reduce',
  });
  try {
    if (definition.now) await context.clock.setFixedTime(definition.now);
    await context.addInitScript(
      ([key, value]) => localStorage.setItem(key, value),
      [themeKey, theme],
    );
    if (definition.init) await context.addInitScript(definition.init, theme);
    /* Nothing leaves the machine: only the local server and the stub answer. */
    await context.route(
      (target) => target.origin !== local,
      async (route) => {
        const request = route.request();
        const answer = await definition.external?.(
          new URL(request.url()),
          request,
        );
        if (args.log && !warmUp && !answer) {
          console.log(`${where}: blocked ${request.method()} ${request.url()}`);
        }
        return answer ? route.fulfill(answer) : route.abort();
      },
    );
    await context.route(
      (target) => target.origin === local && isApi(target),
      stub({ ...set }, where, sink),
    );
    const page = await context.newPage();
    page.setDefaultTimeout(warmUp ? 120_000 : 8000);
    page.on('pageerror', (error) =>
      sink.push(`${where}: ${error.message.split('\n')[0]}`),
    );
    /* Some pages take data from an earlier one, such as a name from a list. */
    if (prime) {
      await page.goto(new URL(prime, origin).href);
      await settle(page);
    }
    await page.goto(new URL(url, origin).href);
    await settle(page);
    if (warmUp) return;
    if (act) {
      await act(page, { theme, width, phone });
      await settle(page);
    }
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    if (overflow) problems.push(`${where}: the page scrolls sideways`);
    const path = join(out, `${where}.png`);
    await page.screenshot({ path, animations: 'disabled' });
    files.push({ path, width });
  } catch (error) {
    sink.push(`${where}: ${error.message.split('\n')[0]}`);
  } finally {
    await context.close();
  }
};

/* One picture with every page, to look at the whole set at once. */
const contactSheet = async () => {
  const page = await browser.newPage({
    viewport: { width: 1880, height: 900 },
  });
  const cells = files
    .map(({ path, width }) => {
      const data = readFileSync(path).toString('base64');
      return `<figure style="margin:0;width:${width < 600 ? 290 : 610}px"><figcaption>${basename(path)}</figcaption><img style="width:100%;display:block" src="data:image/png;base64,${data}"></figure>`;
    })
    .join('');
  await page.setContent(
    `<body style="margin:8px;display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start;background:#777;color:#fff;font:12px sans-serif">${cells}</body>`,
  );
  await page.screenshot({ path: join(out, '_sheet.png'), fullPage: true });
};

try {
  await render(names[0], themes[0], DESKTOP, { warmUp: true });
  for (const theme of themes)
    for (const width of widths)
      for (const name of names) await render(name, theme, width);
  if (args.sheet && files.length > 0) await contactSheet();
} finally {
  await browser.close();
  await server.close();
}

console.log(`Wrote ${files.length} pictures to ${out}`);
if (problems.length > 0) {
  console.error(
    `Problems:\n${[...new Set(problems)].map((p) => `- ${p}`).join('\n')}`,
  );
  process.exitCode = 1;
}
