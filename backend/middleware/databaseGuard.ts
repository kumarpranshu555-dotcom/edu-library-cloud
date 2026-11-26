import type { NextFunction, Request, Response } from 'express';
import { connectDatabase, isDatabaseConnected, getDatabaseHealth } from '../config/database';

/**
 * Ensures MongoDB Atlas is connected before executing database queries.
 * Automatically attempts a reconnection if MONGODB_URI is configured so changes
 * to the MongoDB Atlas IP Access List take effect without restarting the server.
 */
export async function requireDatabase(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!isDatabaseConnected()) {
    await connectDatabase(false);
  }

  if (!isDatabaseConnected()) {
    const health = getDatabaseHealth();
    res.status(503).json({
      error: 'Database not connected',
      code: 'DB_NOT_CONNECTED',
      message: health.message,
    });
    return;
  }

  next();
}
