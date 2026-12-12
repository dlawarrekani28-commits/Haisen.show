import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UPLOADS_ROOT } from './src/server/mediaUpload.ts';
import { createStorefrontRouter } from './src/server/storefrontRoutes.ts';
import { createOwnerRouter } from './src/server/ownerRoutes.ts';
import { createPlatformRouter } from './src/server/platformRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname);
const PORT = Number(process.env['PORT']) || 3000;

async function createServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '7mb' }));

  // Serve tenant-uploaded media cleanly in both dev & production
  fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
  app.use('/uploads', express.static(UPLOADS_ROOT, { maxAge: '7d' }));

  // Multi-tenant API layers
  app.use('/api', createStorefrontRouter());
  app.use('/api/owner', createOwnerRouter());
  app.use('/api/platform', createPlatformRouter());

  const isProd = process.env['NODE_ENV'] === 'production';
  if (!isProd) {
    const vite = await import('vite');
    const viteServer = await vite.createServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer }
      },
      appType: 'custom'
    });
    app.use(viteServer.middlewares);
    app.use('*', async (req: Request, res: Response, next) => {
      if (req.originalUrl.startsWith('/api/') || req.originalUrl.startsWith('/uploads/')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(ROOT_DIR, 'index.html');
        let html = fs.readFileSync(indexPath, 'utf8');
        html = await viteServer.transformIndexHtml(req.originalUrl, html);
        res.status(200).setHeader('Content-Type', 'text/html').end(html);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.originalUrl.startsWith('/api/') || req.originalUrl.startsWith('/uploads/')) {
        next();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`HAISEN multi-tenant platform listening on http://0.0.0.0:${PORT}`);
  });
}

createServer();
