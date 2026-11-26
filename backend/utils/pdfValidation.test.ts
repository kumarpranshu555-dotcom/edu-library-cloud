import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBookPdfStoragePath,
  getMaxPdfUploadBytes,
  hasPdfMagicBytes,
  isBookStoragePathWithinTenant,
  sanitizePdfFileName,
  validateUploadedPdfFile,
} from './pdfValidation';

const SAMPLE_VALID_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n',
  'utf8'
);

test('hasPdfMagicBytes accepts genuine PDF buffers and rejects spoofed content', () => {
  assert.equal(hasPdfMagicBytes(SAMPLE_VALID_PDF), true);
  assert.equal(hasPdfMagicBytes(Buffer.from('<html><script>alert(1)</script></html>')), false);
  assert.equal(hasPdfMagicBytes(Buffer.from('PK\x03\x04')), false);
  assert.equal(hasPdfMagicBytes(Buffer.from('')), false);
});

test('sanitizePdfFileName strips path traversal and unsafe characters', () => {
  assert.equal(sanitizePdfFileName('../../etc/passwd.pdf'), 'passwd.pdf');
  assert.equal(sanitizePdfFileName('C:\\fakepath\\MCA Cloud Notes (2026).PDF'), 'MCA_Cloud_Notes_2026.pdf');
  assert.equal(sanitizePdfFileName('...pdf'), 'ebook.pdf');
});

test('validateUploadedPdfFile enforces MIME type, extension, magic bytes, and size limit', () => {
  const valid = validateUploadedPdfFile({
    originalname: 'distributed_systems.pdf',
    mimetype: 'application/pdf',
    size: SAMPLE_VALID_PDF.length,
    buffer: SAMPLE_VALID_PDF,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.sanitizedFileName, 'distributed_systems.pdf');
    assert.equal(valid.fileSizeBytes, SAMPLE_VALID_PDF.length);
  }

  const badMime = validateUploadedPdfFile({
    originalname: 'notes.pdf',
    mimetype: 'text/html',
    size: SAMPLE_VALID_PDF.length,
    buffer: SAMPLE_VALID_PDF,
  });
  assert.equal(badMime.ok, false);
  if (!badMime.ok) assert.equal(badMime.code, 'INVALID_PDF_MIME_TYPE');

  const spoofedBody = validateUploadedPdfFile({
    originalname: 'evil.pdf',
    mimetype: 'application/pdf',
    size: 20,
    buffer: Buffer.from('<script>bad()</script>'),
  });
  assert.equal(spoofedBody.ok, false);
  if (!spoofedBody.ok) assert.equal(spoofedBody.code, 'INVALID_PDF_SIGNATURE');

  const tooLarge = validateUploadedPdfFile(
    {
      originalname: 'huge.pdf',
      mimetype: 'application/pdf',
      size: SAMPLE_VALID_PDF.length,
      buffer: SAMPLE_VALID_PDF,
    },
    10
  );
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) {
    assert.equal(tooLarge.status, 413);
    assert.equal(tooLarge.code, 'PDF_FILE_TOO_LARGE');
  }
});

test('buildBookPdfStoragePath and isBookStoragePathWithinTenant enforce strict tenant scoping', () => {
  const tenantA = '507f1f77bcf86cd799439011';
  const tenantB = '507f1f77bcf86cd799439022';
  const bookId = '507f1f77bcf86cd799439099';

  const storagePath = buildBookPdfStoragePath(tenantA, bookId, '../DBMS Unit 1.pdf', 'abc123');
  assert.equal(storagePath, `tenants/${tenantA}/books/${bookId}/abc123-DBMS_Unit_1.pdf`);
  assert.equal(isBookStoragePathWithinTenant(storagePath, tenantA), true);
  assert.equal(isBookStoragePathWithinTenant(storagePath, tenantB), false);
  assert.equal(isBookStoragePathWithinTenant(`tenants/${tenantA}/books/../other/a.pdf`, tenantA), false);
  assert.equal(getMaxPdfUploadBytes(100), 50 * 1024 * 1024);
});

test('normalizeSupabaseProjectUrl strips accidental path suffixes and validates protocol', async () => {
  const { normalizeSupabaseProjectUrl } = await import('../config/supabaseStorage');
  assert.equal(
    normalizeSupabaseProjectUrl('https://demo123.supabase.co/rest/v1'),
    'https://demo123.supabase.co'
  );
  assert.equal(
    normalizeSupabaseProjectUrl('https://demo123.storage.supabase.co/storage/v1/s3'),
    'https://demo123.supabase.co'
  );
  assert.equal(
    normalizeSupabaseProjectUrl('https://demo123.supabase.co/'),
    'https://demo123.supabase.co'
  );
  assert.equal(normalizeSupabaseProjectUrl('ftp://demo123.supabase.co'), '');
  assert.equal(normalizeSupabaseProjectUrl('not-a-url'), '');
});
