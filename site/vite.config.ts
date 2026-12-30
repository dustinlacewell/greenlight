import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { productionFiles } from './server/http/plugin.ts';
import { PORT } from './server/production.ts';

const port = +(process.env.GREENLIGHT_PORT ?? PORT);

export default defineConfig({
  plugins: [react(), productionFiles(port)],
  server: { host: '127.0.0.1', port, strictPort: true, fs: { strict: true, allow: [import.meta.dirname, join(import.meta.dirname, '../core')] } },
  build: { outDir: 'dist' },
  test: { setupFiles: ['test/alone.ts'] },
});
