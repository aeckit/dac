import type { SolvedPrimitive } from '@aeckit/dac-json-solver';
import { escapeXml, resolveFontSize, buildTypographyStyleAttr } from './svgUtils';

function hashString(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/**
 * Computes SVG arc path data for curved text centered at `centerAngle`
 * with angular span `spanAngle` in Cartesian coordinates (+Y up).
 * - `direction: 'cw'` sweeps clockwise (upright along top arcs, e.g. 90 deg)
 * - `direction: 'ccw'` sweeps counter-clockwise (upright along bottom arcs, e.g. 270 deg)
 */
export function buildArcTextPathData(
  cx: number,
  cy: number,
  r: number,
  centerAngle: number,
  spanAngle: number,
  direction: 'cw' | 'ccw',
  canvasHeight = 18
): string {
  const clampedSpan = Math.min(359.5, Math.max(1, Math.abs(spanAngle)));
  const half = clampedSpan / 2;

  const startDeg = direction === 'cw' ? centerAngle + half : centerAngle - half;
  const endDeg = direction === 'cw' ? centerAngle - half : centerAngle + half;

  const startRad = (startDeg * Math.PI) / 180;
  const endRad = (endDeg * Math.PI) / 180;

  const x1 = cx + r * Math.cos(startRad);
  const y1 = canvasHeight - (cy + r * Math.sin(startRad));
  const x2 = cx + r * Math.cos(endRad);
  const y2 = canvasHeight - (cy + r * Math.sin(endRad));

  const largeArcFlag = clampedSpan > 180 ? 1 : 0;
  const sweepFlag = direction === 'cw' ? 1 : 0;

  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArcFlag} ${sweepFlag} ${x2} ${y2}`;
}

export function drawArcText(shape: SolvedPrimitive, scale: number, canvasHeight = 18): string {
  const cx = Number(shape.cx ?? 0);
  const cy = Number(shape.cy ?? 0);
  const r = Number(shape.r ?? 1);
  const centerAngle = Number(shape.centerAngle ?? 90);
  const spanAngle = Number(shape.spanAngle ?? 180);
  const direction: 'cw' | 'ccw' = shape.direction === 'ccw' ? 'ccw' : 'cw';
  const text = String(shape.text ?? '');

  if (r <= 0 || text === '') return '';

  const fontSize = resolveFontSize(shape.fontSize, scale, 11);
  const color = shape.color || 'var(--cad-text)';
  const requestedBaseline = shape.dominantBaseline ? String(shape.dominantBaseline) : 'central';
  const styleAttr = buildTypographyStyleAttr(shape);

  // WebKit/QuickLook ignores dominant-baseline="central" on <textPath>;
  // shift the arc baseline radius geometrically so caps center on `r` identically everywhere.
  let pathR = r;
  let svgBaseline = requestedBaseline;
  if (requestedBaseline === 'central' || requestedBaseline === 'middle') {
    const capHalfHeight = fontSize * 0.35;
    pathR = direction === 'cw' ? Math.max(0.001, r - capHalfHeight) : r + capHalfHeight;
    svgBaseline = 'alphabetic';
  }

  const pathD = buildArcTextPathData(cx, cy, pathR, centerAngle, spanAngle, direction, canvasHeight);
  const safeId = String(shape.componentId || 'arctext').replace(/[^a-zA-Z0-9_-]/g, '_');
  const signature = `${safeId}|${cx}|${cy}|${pathR}|${centerAngle}|${spanAngle}|${direction}|${text}`;
  const pathId = `arc-text-${safeId}-${hashString(signature)}`;

  const textLengthAttr =
    shape.textLength !== undefined && shape.textLength !== ''
      ? ` textLength="${escapeXml(String(shape.textLength))}"`
      : '';

  return `<defs><path id="${pathId}" d="${pathD}" fill="none" /></defs><text font-size="${fontSize}" fill="${color}" class="cad-text" dominant-baseline="${escapeXml(svgBaseline)}"${styleAttr}><textPath href="#${pathId}" startOffset="50%" text-anchor="middle"${textLengthAttr}>${escapeXml(text)}</textPath></text>`;
}
