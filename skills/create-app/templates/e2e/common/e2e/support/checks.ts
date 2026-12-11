/*
 * Checks any end-to-end test can run on the app, standalone or inside the
 * fake DIAL Chat host:
 * - accessibility with axe-core (WCAG 2.2 A and AA rules);
 * - layout: no horizontal overflow, and touch targets of at least 44px at
 *   mobile widths, with the same rules as the responsive-design audit
 *   (the kit's `dial-kit-enhanced-target` and `dial-kit-minimum-target`
 *   utilities count as 44px and 24px).
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Frame, type Page } from '@playwright/test';

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/* The DIAL mobile breakpoint: the `mobile:` variant applies below it. */
const MOBILE_MAX_WIDTH = 767;
const ENHANCED_TARGET_PX = 44;
const MINIMUM_TARGET_PX = 24;
const OVERFLOW_TOLERANCE_PX = 1;
const MAX_LISTED = 10;

export interface AccessibilityOptions {
  /**
   * The selector of the iframe the app runs in, when the page is a host:
   * only the app is checked, not the host around it.
   */
  frame?: string;
  /** Rules to skip, each with the reason in a comment where it is passed. */
  disableRules?: string[];
}

/** Fails with one line per axe violation: rule, impact, help, and the first elements. */
export const expectAccessible = async (
  page: Page,
  { frame, disableRules = [] }: AccessibilityOptions = {},
): Promise<void> => {
  let builder = new AxeBuilder({ page }).withTags(AXE_TAGS);
  if (frame) builder = builder.include([frame, 'html']);
  if (disableRules.length) builder = builder.disableRules(disableRules);

  const { violations } = await builder.analyze();
  expect(
    violations.map(
      ({ id, impact, help, nodes }) =>
        `${id} (${impact}): ${help} — ${nodes
          .slice(0, 3)
          .map(({ target }) => target.join(' '))
          .join('; ')}`,
    ),
    'axe violations',
  ).toEqual([]);
};

interface LayoutReport {
  viewport: number;
  /** How far the page scrolls sideways; 0 when it fits. */
  scrollOverflow: number;
  overflowing: string[];
  smallTargets: string[];
}

/* Runs in the app's document. */
const inspectLayout = ({
  mobileMaxWidth,
  enhanced,
  minimum,
  tolerance,
  maxListed,
}: {
  mobileMaxWidth: number;
  enhanced: number;
  minimum: number;
  tolerance: number;
  maxListed: number;
}): LayoutReport => {
  const viewport = document.documentElement.clientWidth;
  const describe = (el: Element): string => {
    const label =
      el.getAttribute('aria-label') ||
      el.textContent?.trim().replace(/\s+/g, ' ').slice(0, 40) ||
      '';
    return `${el.tagName.toLowerCase()}${label ? ` "${label}"` : ''}`;
  };
  const isVisible = (el: Element): boolean => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      style.visibility !== 'hidden' &&
      style.display !== 'none'
    );
  };

  const isOutside = (rect: DOMRect): boolean =>
    rect.right > viewport + tolerance || rect.left < -tolerance;
  /* Clipped by an ancestor that itself fits (overflow hidden, clip, auto, or scroll): the page does not scroll for it. */
  const isClipped = (el: Element): boolean => {
    for (let node = el.parentElement; node; node = node.parentElement) {
      if (
        getComputedStyle(node).overflowX !== 'visible' &&
        !isOutside(node.getBoundingClientRect())
      ) {
        return true;
      }
    }
    return false;
  };

  const overflowing = [...document.querySelectorAll('body *')]
    .filter(isVisible)
    .filter((el) => isOutside(el.getBoundingClientRect()) && !isClipped(el))
    /* The outermost offenders, not every descendant. */
    .filter(
      (el, _, all) => !all.some((other) => other !== el && other.contains(el)),
    )
    .slice(0, maxListed)
    .map(
      (el) =>
        `${describe(el)} (${Math.round(el.getBoundingClientRect().width)}px wide)`,
    );

  const smallTargets: string[] = [];
  if (viewport <= mobileMaxWidth) {
    const selector =
      'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="checkbox"], [role="radio"], [role="switch"], [role="option"]';
    for (const el of document.querySelectorAll(selector)) {
      if (!isVisible(el)) continue;
      const rect = el.getBoundingClientRect();
      const utility = el.closest(
        '.dial-kit-enhanced-target, .dial-kit-minimum-target',
      );
      const floor = utility?.classList.contains('dial-kit-enhanced-target')
        ? enhanced
        : utility
          ? minimum
          : 0;
      /* A documented AA exception (minimum target) is allowed. */
      if (floor === minimum) continue;
      if (
        Math.max(rect.width, floor) >= enhanced &&
        Math.max(rect.height, floor) >= enhanced
      ) {
        continue;
      }
      smallTargets.push(
        `${describe(el)} (${Math.round(rect.width)}x${Math.round(rect.height)})`,
      );
    }
  }

  return {
    viewport,
    scrollOverflow: document.documentElement.scrollWidth - viewport,
    overflowing,
    smallTargets: smallTargets.slice(0, maxListed),
  };
};

export enum Direction {
  Ltr = 'ltr',
  Rtl = 'rtl',
}

/**
 * Checks the layout of the app's document (a page, or the app's frame in a
 * host). For RTL it flips `dir` on the root after load, as the
 * responsive-design audit does, since the app may ship no RTL language yet.
 */
export const expectFitsViewport = async (
  target: Page | Frame,
  direction: Direction = Direction.Ltr,
): Promise<void> => {
  if (direction === Direction.Rtl) {
    await target.evaluate(() => {
      document.documentElement.dir = 'rtl';
    });
  }
  const report = await target.evaluate(inspectLayout, {
    mobileMaxWidth: MOBILE_MAX_WIDTH,
    enhanced: ENHANCED_TARGET_PX,
    minimum: MINIMUM_TARGET_PX,
    tolerance: OVERFLOW_TOLERANCE_PX,
    maxListed: MAX_LISTED,
  });

  expect(
    report.overflowing,
    `elements past the edge of the ${report.viewport}px viewport (${direction})`,
  ).toEqual([]);
  expect(
    report.scrollOverflow,
    `pixels the page scrolls sideways at ${report.viewport}px (${direction})`,
  ).toBeLessThanOrEqual(OVERFLOW_TOLERANCE_PX);
  expect(
    report.smallTargets,
    `touch targets under ${ENHANCED_TARGET_PX}px at ${report.viewport}px (${direction})`,
  ).toEqual([]);
};
