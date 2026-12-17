import type { SolvedPrimitive } from '@aeckit/dac-json-solver';
import { resolveStrokeWidth, resolveHitAreaStrokeWidth } from './svgUtils';

function normalizeAngleDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

/**
 * SVG Arc Drawer (Cartesian +Y = UP, angles in degrees where 0 = +X, 90 = +Y).
 */
export function drawArc(shape: SolvedPrimitive, scale: number, canvasHeight = 18): string {
  const cx = Number(shape.cx ?? 0);
  const cy = Number(shape.cy ?? 0);
  const r = Math.abs(Number(shape.r ?? 0));
  if (r <= 1e-9 || isNaN(cx) || isNaN(cy) || isNaN(r)) return '';

  const startAngle = Number(shape.startAngle ?? 0);
  const endAngle = Number(shape.endAngle ?? 90);
  const sweepDir = shape.sweepDirection === 'cw' ? 'cw' : 'ccw';
  const rawDiff = Math.abs(endAngle - startAngle);
  if (rawDiff <= 1e-9) return '';

  const strokeColor = shape.color || 'var(--cad-stroke)';
  const fillColor = shape.fill || 'none';
  const strokeWidth = resolveStrokeWidth(shape.strokeWidth, scale, 1.5);
  const dashAttr = shape.strokeDasharray && shape.strokeDasharray !== 'none'
    ? ` stroke-dasharray="${shape.strokeDasharray}"`
    : '';
  const hitWidth = resolveHitAreaStrokeWidth(scale);

  let pathD: string;
  if (rawDiff >= 360 - 1e-6) {
    const svgCy = canvasHeight - cy;
    pathD = `M ${cx + r} ${svgCy} A ${r} ${r} 0 1 0 ${cx - r} ${svgCy} A ${r} ${r} 0 1 0 ${cx + r} ${svgCy}`;
  } else {
    const sRad = (startAngle * Math.PI) / 180;
    const eRad = (endAngle * Math.PI) / 180;
    const x1 = cx + r * Math.cos(sRad);
    const y1 = canvasHeight - (cy + r * Math.sin(sRad));
    const x2 = cx + r * Math.cos(eRad);
    const y2 = canvasHeight - (cy + r * Math.sin(eRad));

    const sNorm = normalizeAngleDeg(startAngle);
    const eNorm = normalizeAngleDeg(endAngle);
    const sweepDeg = sweepDir === 'cw'
      ? normalizeAngleDeg(sNorm - eNorm)
      : normalizeAngleDeg(eNorm - sNorm);
    const largeArcFlag = sweepDeg > 180 ? 1 : 0;
    // Cartesian +Y=UP flips to SVG +Y=DOWN, so CCW in Cartesian is sweep-flag=0 in SVG
    const svgSweepFlag = sweepDir === 'cw' ? 1 : 0;

    pathD = `M ${x1} ${y1} A ${r} ${r} 0 ${largeArcFlag} ${svgSweepFlag} ${x2} ${y2}`;
  }

  const hitTarget = `<path d="${pathD}" fill="none" stroke="transparent" stroke-width="${hitWidth}" class="cad-hit-area" />`;
  const visibleArc = `<path d="${pathD}" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeWidth}"${dashAttr} stroke-linecap="round" />`;
  return `${hitTarget}\n${visibleArc}`;
}
