import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPersistedMediaByUrl, UPLOADS_ROOT } from './src/server/mediaUpload.ts';
import { createStorefrontRouter } from './src/server/storefrontRoutes.ts';
import { createOwnerRouter } from './src/server/ownerRoutes.ts';
import { createPlatformRouter } from './src/server/platformRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname);
const cliPortIdx = process.argv.indexOf('--port');
const cliPort = cliPortIdx !== -1 ? Number(process.argv[cliPortIdx + 1]) : 0;
const PORT =
  (Number.isFinite(cliPort) && cliPort > 0 ? cliPort : 0) ||
  Number(process.env['PORT']) ||
  3000;

async function createServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '30mb' }));

  // Serve same-origin ONNX Runtime WASM runtime files (prevents Safari CDN stalls)
  const devOrtDir = path.resolve(ROOT_DIR, 'node_modules', '@huggingface', 'transformers', 'dist');
  const prodOrtDir = path.resolve(ROOT_DIR, 'dist', 'ort-wasm');
  const ortDir = fs.existsSync(devOrtDir) ? devOrtDir : prodOrtDir;
  if (fs.existsSync(ortDir)) {
    app.use('/ort-wasm', express.static(ortDir, { maxAge: '7d' }));
  }

  // Serve tenant-uploaded media cleanly in both dev & production, with DB fallback
  fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
  app.use('/uploads', express.static(UPLOADS_ROOT, { maxAge: '7d' }));
  app.get('/uploads/*', async (req: Request, res: Response) => {
    const cleanPath = req.path.startsWith('/uploads/') ? req.path : '';
    if (!cleanPath || cleanPath.includes('..')) {
      res.status(404).end();
      return;
    }
    const persisted = await loadPersistedMediaByUrl(cleanPath);
    if (!persisted) {
      res.status(404).end();
      return;
    }
    try {
      const diskTarget = path.resolve(UPLOADS_ROOT, cleanPath.slice('/uploads/'.length));
      if (diskTarget.startsWith(UPLOADS_ROOT + path.sep)) {
        fs.mkdirSync(path.dirname(diskTarget), { recursive: true });
        fs.writeFileSync(diskTarget, persisted.buffer);
      }
    } catch {
      // Serve directly from memory even if disk warm-up fails
    }
    res.setHeader('Content-Type', persisted.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.status(200).send(persisted.buffer);
  });

  // Multi-tenant API layers
  app.use('/api', createStorefrontRouter());
  app.use('/api/owner', createOwnerRouter());
  app.use('/api/platform', createPlatformRouter());

  const isProd = process.env['NODE_ENV'] === 'production';
  if (!isProd) {
    const vite = await import('vite');
    const hmrDisabled = process.env['DISABLE_HMR'] === 'true';
    const viteServer = await vite.createServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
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
