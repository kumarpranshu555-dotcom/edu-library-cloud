import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPdfPage,
  clampPdfZoom,
  DEFAULT_PDF_ZOOM,
  formatZoomPercent,
  MAX_PDF_ZOOM,
  MIN_PDF_ZOOM,
  stepPdfZoom,
} from './pdfReader';

test('clampPdfPage constrains page numbers to valid document range', () => {
  assert.equal(clampPdfPage(0, 12), 1);
  assert.equal(clampPdfPage(-5, 12), 1);
  assert.equal(clampPdfPage(6, 12), 6);
  assert.equal(clampPdfPage(99, 12), 12);
  assert.equal(clampPdfPage(Number.NaN, 12), 1);
  assert.equal(clampPdfPage(3, 0), 1);
});

test('clampPdfZoom and stepPdfZoom keep zoom within readable bounds', () => {
  assert.equal(clampPdfZoom(0.1), MIN_PDF_ZOOM);
  assert.equal(clampPdfZoom(5), MAX_PDF_ZOOM);
  assert.equal(stepPdfZoom(DEFAULT_PDF_ZOOM, 'in'), 1.35);
  assert.equal(stepPdfZoom(DEFAULT_PDF_ZOOM, 'out'), 0.95);
  assert.equal(stepPdfZoom(2.0, 'reset'), DEFAULT_PDF_ZOOM);
  assert.equal(formatZoomPercent(1.15), '115%');
});
