import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { config } from './config/index.js';
import { isDatabaseReady } from './lib/db.js';
import { logger } from './lib/logger.js';
import { isStorageReady } from './lib/storage.js';
import { errorHandler, notFound } from './middleware/error-handler.js';
import { apiLimiter } from './middleware/rate-limit.js';
import { webhooksRouter } from './modules/payments/webhooks.routes.js';
import { publicPagesRouter } from './modules/public/public.routes.js';
import { apiRouter } from './routes.js';

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');
const SPA_ROUTES = ['/', '/reset-password', '/accept-invite'];

export function createApp() {
  const app = express();

  app.set('trust proxy', config.app.trustProxy);
  // List endpoints accept nested filters, e.g. ?filter[status]=sent
  app.set('query parser', 'extended');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { upgradeInsecureRequests: config.app.isHttps ? [] : null },
      },
    }),
  );
  app.use(
    cors({
      origin: config.cors.origins.length > 0 ? config.cors.origins : true,
      credentials: true,
    }),
  );
  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/healthz' } }));

  app.get('/healthz', (_req, res) => res.json({ status: 'ok' }));
  app.get('/readyz', async (_req, res) => {
    const checks = { database: isDatabaseReady(), storage: await isStorageReady() };
    const ready = Object.values(checks).every(Boolean);
    res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'not_ready', checks });
  });

  // Mounted before the JSON parser: webhook signatures need the raw body.
  app.use('/api/v1/webhooks', webhooksRouter);

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser(config.auth.cookieSecret));

  app.use('/api/v1', apiLimiter, apiRouter);
  app.use('/api', notFound);

  app.use(publicPagesRouter);
  app.use(express.static(PUBLIC_DIR, { index: false }));
  app.get(SPA_ROUTES, (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
