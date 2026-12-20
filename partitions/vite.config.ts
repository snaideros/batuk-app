import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Sert ./data sur /data/* en dev et copie ./data vers ./dist/data au build,
 * afin que la source de vérité reste exactement /data/catalog.json et /data/songs/*.json.
 */
function serveAndCopyDataPlugin(): Plugin {
  const dataDir = path.resolve(__dirname, 'data');

  return {
    name: 'batuk-data-dir',
    configureServer(server) {
      server.middlewares.use('/data', (req, res, next) => {
        const cleanUrl = (req.url || '/').split('?')[0];
        const safeRel = path.normalize(cleanUrl).replace(/^(\.\.(\/|\\|$))+/, '');
        const filePath = path.join(dataDir, safeRel);
        if (!filePath.startsWith(dataDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          next();
          return;
        }
        if (filePath.endsWith('.json')) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
        }
        fs.createReadStream(filePath).pipe(res);
      });
    },
    closeBundle() {
      const target = path.resolve(__dirname, 'dist', 'data');
      if (fs.existsSync(dataDir)) {
        fs.cpSync(dataDir, target, { recursive: true });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), serveAndCopyDataPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
