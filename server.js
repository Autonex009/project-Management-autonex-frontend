// Local development / self-hosted production SSR server.
//
// This file is NOT used on Vercel (serverless) — see api/ssr.js for that.
// Both wrap the SAME render() from src/entry-server.jsx.
//
//   npm run dev   -> this file, Vite in middleware mode (HMR works)
//   npm run serve -> this file with NODE_ENV=production, serves dist/
import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Production when NODE_ENV says so OR when launched with --prod. The --prod flag
// keeps `npm run serve` cross-platform (PowerShell/cmd cannot set NODE_ENV=x inline).
const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

async function loadServerEnv() {
  try {
    const { loadEnv } = await import('vite');
    const mode = process.env.NODE_ENV && process.env.NODE_ENV !== 'local'
      ? process.env.NODE_ENV
      : isProd
        ? 'production'
        : 'development';
    return loadEnv(mode, __dirname, '');
  } catch {
    return process.env;
  }
}

async function main() {
  const env = await loadServerEnv();
  const PORT = env.PORT || 3000;
  const PROXY_TARGET = env.VITE_PROXY_TARGET || env.BACKEND_URL || env.API_URL || 'http://localhost:8000';

  const app = express();

  // Version check endpoint: never cache so clients detect new Railway deployments
  app.get('/version.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    try {
      const versionPath = path.resolve(__dirname, 'dist/client/version.json');
      if (fs.existsSync(versionPath)) {
        return res.sendFile(versionPath);
      }
    } catch {}
    res.json({
      version: process.env.RAILWAY_GIT_COMMIT_SHA || process.env.VITE_APP_VERSION || 'dev',
      builtAt: new Date().toISOString(),
    });
  });

  // Proxy /api to the backend in production (same-origin /api) and when invoked directly.
  // Local dev bypasses this proxy via VITE_API_URL in .env.local / DEV fallback in api.js.
  // pathFilter keeps the middleware mounted at root so the full "/api/..." path
  // is preserved when forwarded (http-proxy-middleware v3+ behaviour).
  app.use(
    createProxyMiddleware({
      pathFilter: '/api',
      target: PROXY_TARGET,
      changeOrigin: true,
    })
  );

  let vite;
  let render;
  let template;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  } else {
    const { default: sirv } = await import('sirv');
    app.use('/assets', sirv(path.resolve(__dirname, 'dist/client/assets'), { maxAge: 31536000, immutable: true }));
    app.use(sirv(path.resolve(__dirname, 'dist/client'), { extensions: [] }));
    ({ render } = await import('./dist/server/entry-server.js'));
    template = fs.readFileSync(
      path.resolve(__dirname, 'dist/client/index.html'),
      'utf-8'
    );
  }

  // Catch-all page handler. Express 5 no longer accepts a bare '*' path string,
  // so this is a pathless middleware — it runs last, after the
  // asset/static middlewares above (which call next() for page requests).
  app.use(async (req, res, next) => {
    // Only handle GET navigations; let other methods fall through.
    if (req.method !== 'GET') return next();
    const url = req.originalUrl;
    
    // API requests should never fall through to the SSR HTML renderer
    if (url.startsWith('/api/') || url === '/api') {
      res.status(404).json({ detail: 'API endpoint not found. Configure VITE_API_URL to point to the backend.' });
      return;
    }

    // If the request is for a static asset that somehow reached SSR (meaning it doesn't exist), return 404
    if (url.match(/\.(js|css|ico|png|jpg|jpeg|svg|woff|woff2|ttf|eot)$/i)) {
      res.status(404).end('Not found');
      return;
    }

    try {
      let html;
      if (!isProd) {
        let templateHtml = fs.readFileSync(
          path.resolve(__dirname, 'index.html'),
          'utf-8'
        );
        templateHtml = await vite.transformIndexHtml(url, templateHtml);
        const mod = await vite.ssrLoadModule('/src/entry-server.jsx');
        const { html: appHtml } = await mod.render(url, req.headers.cookie || '');
        html = templateHtml.replace('<!--ssr-outlet-->', appHtml);
      } else {
        const { html: appHtml } = await render(url, req.headers.cookie || '');
        html = template.replace('<!--ssr-outlet-->', appHtml);
      }
      
      res.setHeader('Content-Type', 'text/html');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      
      res.status(200).end(html);
    } catch (e) {
      if (!isProd && vite) vite.ssrFixStacktrace(e);
      console.error(e);
      res.status(500).end(e.message);
    }
  });

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`SSR server running at http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'}, API proxy -> ${PROXY_TARGET})`);
  });

  process.on('SIGTERM', () => {
    server.close(() => process.exit(0));
  });
}

main();
