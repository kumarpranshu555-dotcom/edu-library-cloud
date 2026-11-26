export const MIN_PDF_ZOOM = 0.6;
export const MAX_PDF_ZOOM = 2.4;
export const DEFAULT_PDF_ZOOM = 1.15;
export const PDF_ZOOM_STEP = 0.2;

export function clampPdfPage(requestedPage: number, totalPages: number): number {
  const safeTotal = Number.isFinite(totalPages) && totalPages > 0 ? Math.floor(totalPages) : 1;
  if (!Number.isFinite(requestedPage)) return 1;
  return Math.max(1, Math.min(safeTotal, Math.floor(requestedPage)));
}

export function clampPdfZoom(requestedZoom: number): number {
  if (!Number.isFinite(requestedZoom)) return DEFAULT_PDF_ZOOM;
  const clamped = Math.max(MIN_PDF_ZOOM, Math.min(MAX_PDF_ZOOM, requestedZoom));
  return Number(clamped.toFixed(2));
}

export function stepPdfZoom(currentZoom: number, direction: 'in' | 'out' | 'reset'): number {
  if (direction === 'reset') return DEFAULT_PDF_ZOOM;
  const delta = direction === 'in' ? PDF_ZOOM_STEP : -PDF_ZOOM_STEP;
  return clampPdfZoom(currentZoom + delta);
}

export function formatZoomPercent(zoom: number): string {
  return `${Math.round(clampPdfZoom(zoom) * 100)}%`;
}
