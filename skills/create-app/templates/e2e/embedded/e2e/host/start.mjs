/*
 * `npm run start:host`: the app's dev server (with hot reload) configured for
 * the fake DIAL Chat host, plus the host page, so the app can be developed
 * inside a host without a DIAL Chat deployment. The role comes from the
 * package.json script: `node e2e/host/start.mjs <editor | viewer | visualizer>`.
 *
 * The app trusts only the fake host while this runs; .env.local is not
 * changed, and `npm start` keeps using it.
 */
import { createServer, runnerImport } from 'vite';

const ROLES = ['editor', 'viewer', 'visualizer'];

const role = process.argv[2] ?? 'editor';
if (!ROLES.includes(role)) {
  console.error(`Unknown role "${role}". Use one of: ${ROLES.join(', ')}.`);
  process.exit(1);
}

const { module: app } = await runnerImport('./e2e/support/servers.ts');
const { module: host } = await runnerImport('./e2e/support/host-servers.ts');

/* Variables already in the environment take precedence over .env files. */
process.env.VITE_DIAL_HOST_ORIGIN = host.HOST_ORIGIN;
process.env.VITE_DIAL_APP_NAME = host.APP_NAME;

const appServer = await createServer({
  configFile: 'vite.config.ts',
  server: { host: '127.0.0.1', port: app.APP_PORT, strictPort: true },
});
await appServer.listen();

const hostServer = await createServer({
  configFile: 'e2e/host/vite.config.ts',
  server: { host: '127.0.0.1', port: host.HOST_PORT, strictPort: true },
});
await hostServer.listen();

const hostUrl = new URL('/', host.HOST_ORIGIN);
hostUrl.searchParams.set('role', role);
hostUrl.searchParams.set('name', host.APP_NAME);

console.log(`
  App (hot reload)   ${app.APP_ORIGIN}/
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
