import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { env } from './backend/config/env.ts';
import { connectDatabase } from './backend/config/database.ts';
import { createBackendApp } from './backend/app.ts';

// Prevent unhandled rejections or exceptions from crashing Cloud Run container startup
process.on('unhandledRejection', (reason) => {
  console.warn('[EduLibrary Cloud] Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('[EduLibrary Cloud] Uncaught Exception:', error);
});

async function startServer() {
  const app = createBackendApp();
  const isProd = env.nodeEnv === 'production';
  const port = Number(process.env.PORT || env.port || 3000);

  if (!isProd) {
    try {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch (err) {
      console.warn('[EduLibrary Cloud] Vite middleware setup warning in dev:', err);
    }
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  // Bind immediately to 0.0.0.0 and PORT so health checks pass instantly
  app.listen(port, '0.0.0.0', () => {
    console.log(`[EduLibrary Cloud] Server listening on 0.0.0.0:${port} (Env PORT: ${process.env.PORT || 'unspecified'})`);
  });

  // Connect database in the background without blocking server startup
  void connectDatabase().catch((err) => {
    console.warn('[EduLibrary Cloud] Background database connection warning:', err instanceof Error ? err.message : err);
  });
}

startServer().catch((error) => {
  console.error('[EduLibrary Cloud] Failed to start server:', error);
  process.exit(1);
});
