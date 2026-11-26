import express, { type Request } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { apiRouter } from './routes';
import { errorHandler, notFoundApiHandler } from './middleware/errorHandler';

function isAllowedOrigin(origin: string, req: Request, configuredOrigins: string[]): boolean {
  try {
    const parsedOrigin = new URL(origin);
    const originHost = parsedOrigin.host.toLowerCase();
    const originHostname = parsedOrigin.hostname.toLowerCase();

    // 1. Always permit same-origin requests (frontend served by the same Express/Cloud Run host)
    const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)
      ?.split(',')[0]
      ?.trim()
      ?.toLowerCase();
    const requestHost = (req.headers.host || '').trim().toLowerCase();
    if (
      (requestHost && originHost === requestHost) ||
      (forwardedHost && originHost === forwardedHost)
    ) {
      return true;
    }

    // 2. Always permit the configured APP_URL origin if injected by runtime
    const appUrl = (process.env.APP_URL || '').trim();
    if (appUrl) {
      try {
        if (new URL(appUrl).origin === parsedOrigin.origin) {
          return true;
        }
      } catch {
        // Ignore malformed APP_URL
      }
    }

    // 3. Permit local development origins and Cloud Run preview URLs
    if (
      originHostname === 'localhost' ||
      originHostname === '127.0.0.1' ||
      originHostname.endsWith('.run.app')
    ) {
      return true;
    }

    // 4. Permit origins explicitly listed in CORS_ORIGIN
    if (configuredOrigins.length === 0 || configuredOrigins.includes(parsedOrigin.origin)) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export function createBackendApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Security headers compatible with iframe preview & local Vite dev
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  // Explicit origin allowlist for cross-origin API requests (never wildcard with credentials)
  const configuredOrigins = env.corsOrigin
    ? env.corsOrigin
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean)
    : [];

  app.use(
    cors((req, callback) => {
      const origin = req.header('Origin');
      if (!origin || isAllowedOrigin(origin, req, configuredOrigins)) {
        callback(null, {
          origin: true,
          credentials: false,
          allowedHeaders: ['Content-Type', 'Authorization'],
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        });
        return;
      }

      callback(null, {
        origin: false,
      });
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use('/api', apiRouter);
  app.use('/api', notFoundApiHandler);
  app.use(errorHandler);

  return app;
}
