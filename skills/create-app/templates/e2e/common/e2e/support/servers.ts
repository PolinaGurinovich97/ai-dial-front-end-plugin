/*
 * Where Playwright serves the production build of the app. A port of its own,
 * so the tests never reuse a dev server (`npm start`) that runs another build.
 */
export const APP_PORT = 5183;
export const APP_ORIGIN = `http://127.0.0.1:${APP_PORT}`;
