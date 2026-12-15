import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { createCiviTrackApiRouter } from './server/civitrackApi';

async function startServer() {
  const app = express();

  app.use('/api', createCiviTrackApiRouter());

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`CiviTrack web server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
