import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_UPSTREAM_HOSTS = new Set(['nbxzsh.flair.pub']);
const DEFAULT_UPSTREAM_ORIGIN = 'https://nbxzsh.flair.pub';

function getValidatedUpstreamOrigin(): string {
  const configured = (process.env.CHAMBER_API_ORIGIN || DEFAULT_UPSTREAM_ORIGIN).trim();
  try {
    const parsed = new URL(configured);
    if (parsed.protocol !== 'https:' || !ALLOWED_UPSTREAM_HOSTS.has(parsed.hostname)) {
      return DEFAULT_UPSTREAM_ORIGIN;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_UPSTREAM_ORIGIN;
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  const upstreamOrigin = getValidatedUpstreamOrigin();

  app.disable('x-powered-by');

  // Strict allowlisted reverse proxy for /api/* -> https://nbxzsh.flair.pub/api/*
  // Handles JSON, multipart/form-data file uploads, and authenticated binary attachment downloads.
  app.use('/api', async (req, res) => {
    try {
      const subPath = req.originalUrl.startsWith('/api') ? req.originalUrl : `/api${req.url}`;
      const targetUrl = new URL(subPath, upstreamOrigin);

      // Re-verify host to eliminate any path/host override tricks
      if (targetUrl.origin !== upstreamOrigin || !targetUrl.pathname.startsWith('/api/')) {
        res.status(400).json({ code: 0, msg: '非法的接口路径', data: {} });
        return;
      }

      const forwardHeaders = new Headers();
      const allowedForwardHeaders = [
        'accept',
        'content-type',
        'channel',
        'token',
        'authorization',
        'lang',
      ];
      for (const key of allowedForwardHeaders) {
        const val = req.headers[key];
        if (typeof val === 'string' && val.length > 0) {
          forwardHeaders.set(key, val);
        }
      }
      if (!forwardHeaders.has('channel')) {
        forwardHeaders.set('channel', 'weapp');
      }

      const method = req.method.toUpperCase();
      let requestBody: Buffer | undefined;
      if (!['GET', 'HEAD'].includes(method)) {
        const chunks: Buffer[] = [];
        let totalBytes = 0;
        const maxBytes = 15 * 1024 * 1024; // 15 MiB cap (feedback attachment max is 10 MiB)
        await new Promise<void>((resolve, reject) => {
          req.on('data', (chunk: Buffer) => {
            totalBytes += chunk.length;
            if (totalBytes > maxBytes) {
              reject(new Error('PAYLOAD_TOO_LARGE'));
              req.destroy();
              return;
            }
            chunks.push(chunk);
          });
          req.on('end', () => resolve());
          req.on('error', (err) => reject(err));
        });
        if (chunks.length > 0) {
          requestBody = Buffer.concat(chunks);
        }
      }

      const upstreamRes = await fetch(targetUrl.toString(), {
        method,
        headers: forwardHeaders,
        body: requestBody ? new Uint8Array(requestBody) : undefined,
        redirect: 'manual',
      });

      res.status(upstreamRes.status);

      const passthroughResponseHeaders = [
        'content-type',
        'content-disposition',
        'cache-control',
      ];
      for (const h of passthroughResponseHeaders) {
        const v = upstreamRes.headers.get(h);
        if (v) {
          res.setHeader(h, v);
        }
      }

      const arrayBuf = await upstreamRes.arrayBuffer();
      res.send(Buffer.from(arrayBuf));
    } catch (err) {
      if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
        res.status(413).json({ code: 0, msg: '上传文件超出大小限制', data: {} });
        return;
      }
      console.error('[Chamber API Proxy Error]', err instanceof Error ? err.message : 'Unknown error');
      res.status(502).json({
        code: 0,
        msg: '商会接口服务暂时无法连接，请稍后重试',
        data: {},
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Chamber Server] Listening on http://0.0.0.0:${PORT} -> ${upstreamOrigin}/api`);
  });
}

startServer();
