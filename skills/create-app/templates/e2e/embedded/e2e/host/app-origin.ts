/*
 * The origin of the app the host pages embed. start.mjs sets it to the dev
 * server; the end-to-end build embeds APP_ORIGIN.
 */
import { APP_ORIGIN } from '../support/servers';

declare const __DIAL_E2E_APP_ORIGIN__: string | undefined;

export const appOrigin =
  typeof __DIAL_E2E_APP_ORIGIN__ === 'string'
    ? __DIAL_E2E_APP_ORIGIN__
    : APP_ORIGIN;
