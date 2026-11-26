import { Readable } from 'node:stream';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from './env';
import { AppError } from '../middleware/errorHandler';

export interface StorageHealthInfo {
  provider: 'supabase-storage';
  configured: boolean;
  bucket: string;
  bucketConfigured: boolean;
  urlConfigured: boolean;
  serviceRoleKeyConfigured: boolean;
  credentialsConfigured: boolean;
  maxUploadMb: number;
  message: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

/**
 * Normalizes SUPABASE_URL to the Supabase project origin (e.g. https://<ref>.supabase.co),
 * safely stripping accidental path suffixes like /rest/v1, /storage/v1, or /storage/v1/s3.
 */
export function normalizeSupabaseProjectUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    const hostname = parsed.hostname.endsWith('.storage.supabase.co')
      ? parsed.hostname.replace(/\.storage\.supabase\.co$/i, '.supabase.co')
      : parsed.hostname;
    const portPart = parsed.port ? `:${parsed.port}` : '';
    return `${parsed.protocol}//${hostname}${portPart}`;
  } catch {
    return '';
  }
}

export function getStorageHealth(): StorageHealthInfo {
  const bucket = env.supabaseStorageBucket;
  const bucketConfigured = Boolean(bucket);
  const urlConfigured = Boolean(normalizeSupabaseProjectUrl(env.supabaseUrl));
  const serviceRoleKeyConfigured = Boolean(env.supabaseServiceRoleKey);
  const credentialsConfigured = urlConfigured && serviceRoleKeyConfigured;
  const configured = bucketConfigured && credentialsConfigured;

  let message = `Supabase Storage is configured for private PDF upload and streaming (bucket: ${bucket}).`;
  if (!urlConfigured && !serviceRoleKeyConfigured) {
    message =
      'Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server to enable private PDF uploads.';
  } else if (!urlConfigured) {
    message = 'SUPABASE_URL is missing or invalid on the server.';
  } else if (!serviceRoleKeyConfigured) {
    message = 'SUPABASE_SERVICE_ROLE_KEY is missing on the server.';
  } else if (!bucketConfigured) {
    message = 'SUPABASE_STORAGE_BUCKET is missing on the server.';
  }

  return {
    provider: 'supabase-storage',
    configured,
    bucket,
    bucketConfigured,
    urlConfigured,
    serviceRoleKeyConfigured,
    credentialsConfigured,
    maxUploadMb: env.maxPdfUploadMb,
    message,
  };
}

function getSupabaseAdminClient(): { client: SupabaseClient; bucket: string } {
  const url = normalizeSupabaseProjectUrl(env.supabaseUrl);
  const serviceRoleKey = env.supabaseServiceRoleKey;
  const bucket = env.supabaseStorageBucket;

  if (!url || !serviceRoleKey || !bucket) {
    throw new AppError(
      503,
      'STORAGE_NOT_CONFIGURED',
      'Document storage is not configured on the server. Please contact your administrator.'
    );
  }

  const configKey = `${url}|${serviceRoleKey.length}|${serviceRoleKey.slice(0, 6)}|${serviceRoleKey.slice(-4)}`;
  if (!cachedClient || cachedConfigKey !== configKey) {
    cachedClient = createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    cachedConfigKey = configKey;
  }

  return { client: cachedClient, bucket };
}

function formatSafeStorageError(error: unknown): string {
  if (!error || typeof error !== 'object') return 'Unknown storage error';
  const errObj = error as { statusCode?: unknown; status?: unknown; message?: unknown; name?: unknown };
  const status = errObj.statusCode ?? errObj.status ?? '';
  const rawMessage = typeof errObj.message === 'string' ? errObj.message : '';
  // Redact any URLs or token-like strings before logging or returning diagnostics
  const sanitized = rawMessage
    .replace(/https?:\/\/\S+/gi, '[redacted-url]')
    .replace(/(eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|sb_[a-z]+_[A-Za-z0-9_-]+)/g, '[redacted-key]')
    .slice(0, 160);
  return [status ? `status=${status}` : '', sanitized].filter(Boolean).join(' ').trim() || 'Unknown storage error';
}

/**
 * Uploads a validated PDF buffer to a private tenant-scoped Supabase Storage path
 * inside the private `library-pdfs` bucket. Never creates or returns public URLs.
 */
export async function uploadBookPdfToStorage(params: {
  storagePath: string;
  buffer: Buffer;
  originalFileName: string;
  tenantId: string;
  bookId: string;
}): Promise<void> {
  const { client, bucket } = getSupabaseAdminClient();

  try {
    const { error } = await client.storage.from(bucket).upload(params.storagePath, params.buffer, {
      contentType: 'application/pdf',
      cacheControl: '0',
      upsert: false,
    });

    if (error) {
      const safeDetail = formatSafeStorageError(error);
      console.error(`[EduLibrary Storage] Upload failed (${safeDetail})`);
      throw new AppError(
        502,
        'STORAGE_UPLOAD_FAILED',
        'Unable to upload the PDF. Please try again.'
      );
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    const safeDetail = formatSafeStorageError(error);
    console.error(`[EduLibrary Storage] Upload exception (${safeDetail})`);
    throw new AppError(
      502,
      'STORAGE_UPLOAD_FAILED',
      'Unable to upload the PDF. Please try again.'
    );
  }
}

/**
 * Downloads a private book PDF from Supabase Storage on the server after JWT and
 * tenant authorization checks, returning a Node Readable stream for Express piping.
 */
export async function openBookPdfReadStream(storagePath: string): Promise<{
  stream: Readable;
  contentLength?: number;
  contentType: string;
}> {
  const { client, bucket } = getSupabaseAdminClient();

  try {
    const { data, error } = await client.storage.from(bucket).download(storagePath);

    if (error || !data) {
      const errStatus =
        typeof (error as { statusCode?: unknown; status?: unknown } | null)?.statusCode === 'string' ||
        typeof (error as { statusCode?: unknown; status?: unknown } | null)?.statusCode === 'number'
          ? Number((error as { statusCode?: unknown }).statusCode)
          : Number((error as { status?: unknown } | null)?.status || 0);
      const errMsg = String(error?.message || '').toLowerCase();

      if (errStatus === 404 || errMsg.includes('not found') || errMsg.includes('no such')) {
        throw new AppError(
          404,
          'PDF_OBJECT_MISSING',
          'The requested PDF document could not be found.'
        );
      }

      throw new AppError(
        502,
        'STORAGE_READ_FAILED',
        'Unable to load the PDF document. Please try again.'
      );
    }

    const arrayBuffer = await data.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    return {
      stream: Readable.from(buffer),
      contentLength: buffer.length,
      contentType: 'application/pdf',
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(
      502,
      'STORAGE_READ_FAILED',
      'Unable to load the PDF document. Please try again.'
    );
  }
}

/**
 * Best-effort server-side cleanup of a private PDF object in Supabase Storage when
 * a book is deleted, replaced, or rolled back after a failed database write.
 */
export async function deleteBookPdfFromStorage(storagePath: string): Promise<void> {
  if (!storagePath || !getStorageHealth().configured) return;
  try {
    const { client, bucket } = getSupabaseAdminClient();
    await client.storage.from(bucket).remove([storagePath]);
  } catch {
    // Best-effort cleanup; never expose credentials or block DB cleanup
  }
}
