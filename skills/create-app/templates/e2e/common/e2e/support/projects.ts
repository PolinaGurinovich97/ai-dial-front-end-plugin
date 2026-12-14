import { devices, type Project } from '@playwright/test';

/*
 * Every test runs in each project:
 * - desktop: Chromium at 1280px;
 * - mobile: a phone at 360px, the narrowest width DIAL apps support, with
 *   touch, so layout checks also measure touch targets;
 * - webkit: Safari's engine, which treats cookies and storage in a
 *   cross-site iframe more strictly than Chromium.
 */
export const PROJECTS: Project[] = [
  { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  {
    name: 'mobile',
    use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } },
  },
  { name: 'webkit', use: { ...devices['Desktop Safari'] } },
];
