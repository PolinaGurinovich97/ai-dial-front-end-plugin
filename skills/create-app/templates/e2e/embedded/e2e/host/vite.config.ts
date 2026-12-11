import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

const page = (name: string): string =>
  fileURLToPath(new URL(name, import.meta.url));

/*
 * The fake DIAL Chat host page and the untrusted page. Playwright builds and
 * serves them, passing the port from e2e/support/servers.ts; they are never
 * deployed.
 */
export default defineConfig({
  root: page('.'),
  build: {
    outDir: page('../../dist-e2e/host'),
    emptyOutDir: true,
    rollupOptions: {
      input: { host: page('index.html'), untrusted: page('untrusted.html') },
    },
  },
  preview: { host: '127.0.0.1', strictPort: true },
});
