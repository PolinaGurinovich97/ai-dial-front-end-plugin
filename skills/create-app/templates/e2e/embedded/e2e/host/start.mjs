/*
 * `npm run start:host`: the app's dev server (with hot reload) configured for
 * the fake DIAL Chat host, plus the host page, so the app can be developed
 * inside a host without a DIAL Chat deployment. The role comes from the
 * package.json script: `node e2e/host/start.mjs <editor | viewer | visualizer>`.
 *
 * It uses ports of its own (DEV_* in e2e/support/host-servers.ts), so it can
 * run next to `npm start` and `npm run test:e2e`. The app trusts only the
 * fake host while this runs; .env.local is not changed.
 */
import { createServer, runnerImport } from 'vite';

const ROLES = ['editor', 'viewer', 'visualizer'];

const role = process.argv[2] ?? 'editor';
if (!ROLES.includes(role)) {
  console.error(`Unknown role "${role}". Use one of: ${ROLES.join(', ')}.`);
  process.exit(1);
}

const { module: host } = await runnerImport('./e2e/support/host-servers.ts');

/* Variables already in the environment take precedence over .env files. */
process.env.VITE_DIAL_HOST_ORIGIN = host.DEV_HOST_ORIGIN;
process.env.VITE_DIAL_APP_NAME = host.APP_NAME;

const appServer = await createServer({
  configFile: 'vite.config.ts',
  server: { host: '127.0.0.1', port: host.DEV_APP_PORT, strictPort: true },
});
await appServer.listen();

const hostServer = await createServer({
  configFile: 'e2e/host/vite.config.ts',
  server: { host: '127.0.0.1', port: host.DEV_HOST_PORT, strictPort: true },
  /* The host page embeds the dev server instead of the end-to-end build. */
  define: { __DIAL_E2E_APP_ORIGIN__: JSON.stringify(host.DEV_APP_ORIGIN) },
});
await hostServer.listen();

const hostUrl = new URL('/', host.DEV_HOST_ORIGIN);
hostUrl.searchParams.set('role', role);
hostUrl.searchParams.set('name', host.APP_NAME);

console.log(`
  App (hot reload)   ${host.DEV_APP_ORIGIN}/
  Fake DIAL Chat     ${hostUrl.toString()}

  Open the fake DIAL Chat. Add &theme=dark, &id=<application id>,
  &conversationId=<id> or &authProvider=<id> to change what it passes.
`);

const close = async () => {
  await Promise.all([appServer.close(), hostServer.close()]);
  process.exit(0);
};
process.on('SIGINT', close);
process.on('SIGTERM', close);
