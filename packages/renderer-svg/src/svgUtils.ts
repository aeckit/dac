export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveStrokeWidth(raw: unknown, scale: number, defaultPts = 2): number {
  if (raw === undefined || raw === null || raw === '') {
    return (defaultPts / 72) / scale;
  }
  const pts = Number(raw);
  return ((isNaN(pts) ? defaultPts : pts) / 72) / scale;
}

/**
 * Returns a scale-aware transparent hit-target stroke width in model units.
 * Preserves 0.5 at 1:1 scale while staying comfortably clickable at architectural plan scales.
 */
export function resolveHitAreaStrokeWidth(scale: number): number {
  const safeScale = scale > 0 ? scale : 1;
  return Math.max(0.5, 0.2 / safeScale);
}

export function resolveFontSize(raw: unknown, scale: number, defaultPts = 11): number {
  let parsedPts = defaultPts;
  if (typeof raw === 'string' && raw.includes('/')) {
    const parts = raw.split('/');
    const computed = (Number(parts[0]) / Number(parts[1])) * 72;
    if (!isNaN(computed)) parsedPts = computed;
  } else if (raw !== undefined && raw !== null && raw !== '') {
    const numeric = Number(raw);
    if (!isNaN(numeric)) parsedPts = numeric;
  }
  return (parsedPts / 72) / scale;
}

export function buildTypographyStyleAttr(shape: {
  fontFamily?: unknown;
  fontWeight?: unknown;
  letterSpacing?: unknown;
  color?: unknown;
}): string {
  const parts: string[] = [];
  if (shape.fontFamily !== undefined && shape.fontFamily !== '') {
    parts.push(`font-family: ${escapeXml(String(shape.fontFamily))}`);
  }
  if (shape.fontWeight !== undefined && shape.fontWeight !== '') {
    parts.push(`font-weight: ${escapeXml(String(shape.fontWeight))}`);
  }
  if (shape.letterSpacing !== undefined && shape.letterSpacing !== '') {
    parts.push(`letter-spacing: ${escapeXml(String(shape.letterSpacing))}`);
  }
  if (shape.color !== undefined && shape.color !== '') {
    parts.push(`fill: ${escapeXml(String(shape.color))}`);
  }
  return parts.length > 0 ? ` style="${parts.join('; ')}"` : '';
}
