import mongoose from 'mongoose';
import { env } from './env';
import { ensureInitialCatalogSeeded } from '../utils/autoSeed';

export type DatabaseStatus = 'connected' | 'disconnected' | 'error';

let lastConnectionError: string | null = null;
let lastAttemptTimestamp = 0;
let activeConnectPromise: Promise<boolean> | null = null;

const RETRY_COOLDOWN_MS = 5000;

function getConfiguredMongoUri(): string {
  return (process.env.MONGODB_URI || env.mongodbUri || '').trim();
}

function formatAtlasConnectionMessage(rawMessage: string): string {
  if (/ip that isn't whitelisted|Could not connect to any servers in your MongoDB Atlas cluster/i.test(rawMessage)) {
    return 'MongoDB Atlas blocked the connection because this cloud server IP is not whitelisted yet. In MongoDB Atlas, open Network Access -> Add IP Address -> select "Allow Access from Anywhere" (0.0.0.0/0) -> Confirm, then click "Retry Connection".';
  }
  if (/bad auth|Authentication failed/i.test(rawMessage)) {
    return 'MongoDB Atlas authentication failed. Verify the database username and password in your MONGODB_URI secret.';
  }
  return rawMessage;
}

export async function connectDatabase(force = false): Promise<boolean> {
  if (mongoose.connection.readyState === 1) {
    lastConnectionError = null;
    return true;
  }

  const mongodbUri = getConfiguredMongoUri();
  if (!mongodbUri) {
    lastConnectionError = 'MONGODB_URI environment variable is not configured.';
    return false;
  }

  if (activeConnectPromise) {
    return activeConnectPromise;
  }

  const now = Date.now();
  if (!force && lastAttemptTimestamp > 0 && now - lastAttemptTimestamp < RETRY_COOLDOWN_MS) {
    return false;
  }

  lastAttemptTimestamp = now;
  activeConnectPromise = (async () => {
    try {
      mongoose.set('strictQuery', true);
      await mongoose.connect(mongodbUri, {
        serverSelectionTimeoutMS: 5000,
      });
      lastConnectionError = null;
      console.log('[EduLibrary DB] Connected to MongoDB Atlas.');
      await ensureInitialCatalogSeeded();
      return true;
    } catch (error) {
      const rawMessage =
        error instanceof Error ? error.message : 'Unable to connect to MongoDB Atlas.';
      lastConnectionError = formatAtlasConnectionMessage(rawMessage);
      // Use console.warn so cloud platform log monitors do not treat an external Atlas IP
      // whitelist block as an uncaught server process crash.
      console.warn('[EduLibrary DB] MongoDB Atlas connection pending:', lastConnectionError);
      return false;
    } finally {
      activeConnectPromise = null;
    }
  })();

  return activeConnectPromise;
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export function getDatabaseHealth(): {
  status: DatabaseStatus;
  configured: boolean;
  message: string;
} {
  if (isDatabaseConnected()) {
    return {
      status: 'connected',
      configured: true,
      message: 'Connected to MongoDB Atlas.',
    };
  }
  if (!getConfiguredMongoUri()) {
    return {
      status: 'disconnected',
      configured: false,
      message:
        'MONGODB_URI is not configured. Set MONGODB_URI in your .env file or Secrets panel to enable live database operations.',
    };
  }
  return {
    status: 'error',
    configured: true,
    message:
      lastConnectionError ||
      'MongoDB Atlas connection is currently unavailable. Verify your MONGODB_URI and Atlas Network Access IP whitelist (0.0.0.0/0).',
  };
}
