#!/usr/bin/env node
/*
 * Responsive audit for a running DIAL front-end app. Opens one URL at several
 * widths in headless Chromium, saves a screenshot per width, and reports:
 *   - horizontal overflow (page scroll width and the widest offending elements);
 *   - touch targets under 44x44 CSS px at mobile widths, honouring the kit's
 *     `dial-kit-enhanced-target` (44px) and `dial-kit-minimum-target` (24px,
 *     a documented AA exception) pointer-target utilities;
 *   - console errors and uncaught page errors.
 * It only finds candidates; read the screenshots and the code before reporting.
 *
 *   node <skill-dir>/audit.mjs <url> [--widths 360,900,1280,1920] [--height 800]
 *        [--out <dir>] [--wait-for <visible text>] [--rtl]
 *        [--storage-state <playwright-auth.json>] [--playwright <path to the playwright package>]
 *
 * Playwright is resolved from the project (`playwright`, `@playwright/test` or
 * `playwright-core`) unless --playwright points at an installed package.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const MOBILE_MAX_WIDTH = 1279;
const ENHANCED_TARGET_PX = 44;
const MINIMUM_TARGET_PX = 24;
const OVERFLOW_TOLERANCE_PX = 2;
const MAX_LISTED = 12;

const argv = process.argv.slice(2);
const valueOf = (flag, fallback = null) => {
  const index = argv.indexOf(flag);
  return index === -1 ? fallback : argv[index + 1];
};
const url = argv.find((arg, i) => !arg.startsWith('--') && !argv[i - 1]?.startsWith('--'));
if (!url) {
  console.error('Usage: node audit.mjs <url> [--widths 360,900,1280,1920] [--out <dir>] [--rtl]');
  process.exit(2);
}
const widths = valueOf('--widths', '360,900,1280,1920').split(',').map(Number);
const height = Number(valueOf('--height', '800'));
const outDir = resolve(valueOf('--out', 'responsive-audit'));
const waitForText = valueOf('--wait-for');
const storageState = valueOf('--storage-state');
const withRtl = argv.includes('--rtl');

const loadPlaywright = () => {
  const explicit = valueOf('--playwright');
  const require = createRequire(join(process.cwd(), 'package.json'));
  const candidates = explicit
    ? [resolve(explicit)]
    : ['playwright', '@playwright/test', 'playwright-core'];
  for (const name of candidates) {
    try {
      return require(name);
    } catch {
      /* try the next candidate */
    }
  }
  return null;
};

const launch = async (chromium) => {
  const attempts = [{}, { channel: 'chrome' }, { channel: 'msedge' }];
  let lastError;
  for (const options of attempts) {
    try {
      return await chromium.launch(options);
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(
    `No Chromium browser could be launched. Run \`npx playwright install chromium\`, or install Chrome. Last error: ${lastError?.message}`,
  );
};

/* Runs in the page. */
const inspectPage = ({ checkTargets, enhanced, minimum, tolerance, maxListed }) => {
  const viewport = document.documentElement.clientWidth;
  const describe = (el) => {
    const label =
      el.getAttribute('aria-label') ||
      el.textContent?.trim().replace(/\s+/g, ' ').slice(0, 40) ||
      '';
    const cls = (el.getAttribute('class') ?? '').slice(0, 60);
    return `${el.tagName.toLowerCase()}${label ? ` "${label}"` : ''}${cls ? ` .${cls}` : ''}`;
  };
  const isVisible = (el) => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
  };

  const isOutside = (rect) => rect.right > viewport + tolerance || rect.left < -tolerance;
  /*
   * Clipped by an ancestor that itself fits (overflow hidden, clip, auto or
   * scroll), such as a decorative blob in an `overflow-hidden` card: the page
   * does not scroll for it, so it is not an overflow.
   */
  const isClipped = (el) => {
    for (let node = el.parentElement; node; node = node.parentElement) {
      if (getComputedStyle(node).overflowX !== 'visible' && !isOutside(node.getBoundingClientRect())) {
        return true;
      }
    }
    return false;
  };

  const overflowing = [...document.querySelectorAll('body *')]
    .filter((el) => isVisible(el))
    .filter((el) => isOutside(el.getBoundingClientRect()) && !isClipped(el))
    /* Report the outermost offenders, not every descendant. */
    .filter((el, _, all) => !all.some((other) => other !== el && other.contains(el)))
    .slice(0, maxListed)
    .map((el) => `${describe(el)} (${Math.round(el.getBoundingClientRect().width)}px wide)`);

  const small = [];
  const exceptions = [];
  if (checkTargets) {
    const selector =
      'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="checkbox"], [role="radio"], [role="switch"], [role="option"]';
    for (const el of document.querySelectorAll(selector)) {
      if (!isVisible(el)) continue;
      const rect = el.getBoundingClientRect();
      const target = el.closest('.dial-kit-enhanced-target, .dial-kit-minimum-target');
      const floor = target?.classList.contains('dial-kit-enhanced-target')
        ? enhanced
        : target
          ? minimum
          : 0;
      const w = Math.max(rect.width, floor);
      const h = Math.max(rect.height, floor);
      if (w >= enhanced && h >= enhanced) continue;
      const entry = `${describe(el)} (${Math.round(rect.width)}x${Math.round(rect.height)})`;
      if (floor === minimum) exceptions.push(entry);
      else small.push(entry);
    }
  }

  return {
    scrollWidth: document.documentElement.scrollWidth,
    viewport,
    overflowing,
    small: small.slice(0, maxListed),
    smallCount: small.length,
    exceptions: exceptions.slice(0, maxListed),
    exceptionCount: exceptions.length,
  };
};

const main = async () => {
  const playwright = loadPlaywright();
  if (!playwright?.chromium) {
    console.error(
      'Playwright is not installed in this project. Add it as a dev dependency (`npm install -D playwright`) or pass --playwright <path to an installed playwright package>.',
    );
    process.exit(2);
  }
  mkdirSync(outDir, { recursive: true });
  const browser = await launch(playwright.chromium);
  const directions = withRtl ? ['ltr', 'rtl'] : ['ltr'];
  let problems = 0;

  try {
    for (const width of widths) {
      for (const dir of directions) {
        const context = await browser.newContext({
          viewport: { width, height },
          hasTouch: width <= MOBILE_MAX_WIDTH,
          ...(storageState ? { storageState } : {}),
        });
        const page = await context.newPage();
        const errors = [];
        page.on('console', (message) => {
          if (message.type() === 'error') errors.push(message.text());
        });
        page.on('pageerror', (error) => errors.push(error.message));

        await page.goto(url, { waitUntil: 'networkidle' });
        if (waitForText) await page.getByText(waitForText).first().waitFor();
        if (dir === 'rtl') {
          await page.evaluate(() => {
            document.documentElement.dir = 'rtl';
          });
        }

        const result = await page.evaluate(inspectPage, {
          checkTargets: width <= MOBILE_MAX_WIDTH,
          enhanced: ENHANCED_TARGET_PX,
          minimum: MINIMUM_TARGET_PX,
          tolerance: OVERFLOW_TOLERANCE_PX,
          maxListed: MAX_LISTED,
        });
        const shot = join(outDir, `${width}${dir === 'rtl' ? '-rtl' : ''}.png`);
        await page.screenshot({ path: shot, fullPage: true });
        await context.close();

        const pageScrolls = result.scrollWidth > result.viewport + OVERFLOW_TOLERANCE_PX;
        problems += Number(pageScrolls) + result.overflowing.length + result.smallCount + errors.length;

        console.log(`\n## ${width}px ${dir.toUpperCase()}  ->  ${shot}`);
        console.log(
          pageScrolls
            ? `- horizontal scroll: page is ${result.scrollWidth}px wide in a ${result.viewport}px viewport`
            : '- horizontal scroll: none',
        );
        for (const item of result.overflowing) console.log(`  overflow: ${item}`);
        if (width <= MOBILE_MAX_WIDTH) {
          console.log(`- touch targets under ${ENHANCED_TARGET_PX}px: ${result.smallCount}`);
          for (const item of result.small) console.log(`  small: ${item}`);
          if (result.exceptionCount) {
            console.log(
              `- kit minimum-target controls (documented AA exceptions, 24px): ${result.exceptionCount}`,
            );
            for (const item of result.exceptions) console.log(`  exception: ${item}`);
          }
        }
        console.log(`- console errors: ${errors.length}`);
        for (const error of errors.slice(0, MAX_LISTED)) console.log(`  error: ${error}`);
      }
    }
  } finally {
    await browser.close();
  }

  console.log(`\n${problems === 0 ? 'No candidates.' : `${problems} candidate(s); verify each in the screenshots and code.`}`);
};

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
