import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

// If JWT_SECRET is not provided in environment, generate an ephemeral per-process
// secret in memory so tokens are never signed with a hardcoded static literal.
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');

export const env = {
  get nodeEnv(): string {
    return process.env.NODE_ENV || 'development';
  },
  get port(): number {
    return Number(process.env.PORT || 3000);
  },
  get mongodbUri(): string {
    return (process.env.MONGODB_URI || '').trim();
  },
  get jwtSecret(): string {
    return (process.env.JWT_SECRET || '').trim() || EPHEMERAL_JWT_SECRET;
  },
  get hasExplicitJwtSecret(): boolean {
    return Boolean((process.env.JWT_SECRET || '').trim());
  },
  get jwtExpiresIn(): string {
    return (process.env.JWT_EXPIRES_IN || '7d').trim();
  },
  get corsOrigin(): string {
    return (process.env.CORS_ORIGIN || '').trim();
  },
  get seedSuperAdminEmail(): string {
    return (process.env.SEED_SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  },
  get seedSuperAdminPassword(): string {
    return (process.env.SEED_SUPER_ADMIN_PASSWORD || '').trim();
  },
  get hasSeedSuperAdminConfig(): boolean {
    return (
      Boolean((process.env.SEED_SUPER_ADMIN_EMAIL || '').trim()) &&
      (process.env.SEED_SUPER_ADMIN_PASSWORD || '').trim().length >= 8
    );
  },
  get supabaseUrl(): string {
    return (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  },
  get supabaseServiceRoleKey(): string {
    return (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  },
  get supabaseStorageBucket(): string {
    return (process.env.SUPABASE_STORAGE_BUCKET || 'library-pdfs').trim() || 'library-pdfs';
  },
  get maxPdfUploadMb(): number {
    const parsed = Number(process.env.MAX_PDF_UPLOAD_MB || 25);
    return Number.isFinite(parsed) && parsed > 0 ? Math.min(Math.max(1, parsed), 50) : 25;
  },
};
