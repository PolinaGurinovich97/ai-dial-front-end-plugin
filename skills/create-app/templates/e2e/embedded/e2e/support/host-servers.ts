/*
 * Where the fake DIAL Chat host listens. The app (e2e/support/servers.ts) and
 * the host run on different origins, as in production, so the browser
 * enforces the same cross-origin rules on the iframe and on postMessage.
 */
export const HOST_PORT = 5184;
export const HOST_ORIGIN = `http://127.0.0.1:${HOST_PORT}`;

/**
 * A host the app is not configured to trust: the fake host's server under
 * another name. It stays on loopback, because Chrome's Local Network Access
 * checks block a public origin from framing the app on 127.0.0.1.
 */
export const UNTRUSTED_HOST_ORIGIN = `http://localhost:${HOST_PORT}`;

/**
 * `npm run start:host` (e2e/host/start.mjs): the app's dev server and the host
 * page, on ports of their own. Playwright reuses a server it finds on its own
 * ports, so sharing them would run the tests against the dev server.
 */
export const DEV_APP_PORT = 5185;
export const DEV_HOST_PORT = 5186;
export const DEV_APP_ORIGIN = `http://127.0.0.1:${DEV_APP_PORT}`;
export const DEV_HOST_ORIGIN = `http://127.0.0.1:${DEV_HOST_PORT}`;

/**
 * The protocol name the end-to-end build uses: the editor's `applicationName`,
 * or the viewer title or visualizer registry title (`VITE_DIAL_APP_NAME`).
 */
export const APP_NAME = 'E2E App';
