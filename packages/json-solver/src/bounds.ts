import type { SolvedGroup } from './types';

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  hasGeometry: boolean;
}

function normalizeAngleDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function includeArcBounds(
  shape: any,
  include: (x: number, y: number) => void
): void {
  const cx = Number(shape.cx ?? 0);
  const cy = Number(shape.cy ?? 0);
  const r = Math.abs(Number(shape.r ?? 0));
  const startAngle = Number(shape.startAngle ?? 0);
  const endAngle = Number(shape.endAngle ?? 90);
  const sweepDir = shape.sweepDirection === 'cw' ? 'cw' : 'ccw';

  const sRad = (startAngle * Math.PI) / 180;
  const eRad = (endAngle * Math.PI) / 180;
  include(cx + r * Math.cos(sRad), cy + r * Math.sin(sRad));
  include(cx + r * Math.cos(eRad), cy + r * Math.sin(eRad));

  const rawDiff = Math.abs(endAngle - startAngle);
  if (rawDiff >= 360 - 1e-6) {
    include(cx + r, cy);
    include(cx - r, cy);
    include(cx, cy + r);
    include(cx, cy - r);
    return;
  }
  if (rawDiff <= 1e-9) return;

  const sNorm = normalizeAngleDeg(startAngle);
  const eNorm = normalizeAngleDeg(endAngle);
  const sweep = sweepDir === 'cw' ? normalizeAngleDeg(sNorm - eNorm) : normalizeAngleDeg(eNorm - sNorm);

  for (const cardinal of [0, 90, 180, 270]) {
    const dist = sweepDir === 'cw'
      ? normalizeAngleDeg(sNorm - cardinal)
      : normalizeAngleDeg(cardinal - sNorm);
    if (dist <= sweep + 1e-9) {
      const cRad = (cardinal * Math.PI) / 180;
      include(cx + r * Math.cos(cRad), cy + r * Math.sin(cRad));
    }
  }
}

export interface BoundingBoxOptions {
  /** Whether to include groups/shapes with `visible: false`. Defaults to `true`. */
  includeHidden?: boolean;
}

/**
 * Computes the exact Cartesian 2D bounding box across all shapes in solved groups.
 */
export function computeBoundingBox(
  groups: SolvedGroup[],
  options: BoundingBoxOptions = {}
): BoundingBox {
  const includeHidden = options.includeHidden ?? true;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let hasGeometry = false;

  const include = (x: number, y: number) => {
    if (!isNaN(x) && !isNaN(y)) {
      hasGeometry = true;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  };

  for (const group of groups) {
    if (!includeHidden && group.visible === false) continue;
    for (const shape of group.shapes as any[]) {
      if (!includeHidden && shape.visible === false) continue;
      if (shape.type === 'CAD::Shape::Rectangle' || shape.type === 'Rectangle') {
        const x = Number(shape.x ?? 0);
        const y = Number(shape.y ?? 0);
        include(x, y);
        include(x + Number(shape.width || 0), y + Number(shape.height || 0));
      } else if (
        shape.type === 'CAD::Shape::Line' ||
        shape.type === 'CAD::Annotation::Dimension' ||
        shape.type === 'Line' ||
        shape.type === 'Dimension'
      ) {
        include(Number(shape.x1), Number(shape.y1));
        include(Number(shape.x2), Number(shape.y2));
      } else if (shape.type === 'CAD::Shape::Circle' || shape.type === 'Circle') {
        const cx = Number(shape.cx ?? 0);
        const cy = Number(shape.cy ?? 0);
        const r = Number(shape.radius ?? shape.r ?? 1);
        include(cx - r, cy - r);
        include(cx + r, cy + r);
      } else if (shape.type === 'CAD::Shape::Arc' || shape.type === 'Arc') {
        includeArcBounds(shape, include);
      } else if (shape.type === 'CAD::Shape::Polyline' || shape.type === 'Polyline') {
        if (Array.isArray(shape.points)) {
          for (const pt of shape.points) {
            if (Array.isArray(pt) && pt.length >= 2) {
              include(Number(pt[0]), Number(pt[1]));
            }
          }
        }
      } else if (shape.type === 'CAD::Annotation::Text' || shape.type === 'Text') {
        include(Number(shape.x), Number(shape.y));
      } else if (shape.type === 'CAD::Annotation::ArcText' || shape.type === 'ArcText') {
        const cx = Number(shape.cx ?? 0);
        const cy = Number(shape.cy ?? 0);
        const r = Number(shape.r ?? 0);
        const fontPad = (Number(shape.fontSize ?? 11) / 72) * 0.75;
        const extent = r + (isNaN(fontPad) ? 0.15 : fontPad);
        include(cx - extent, cy - extent);
        include(cx + extent, cy + extent);
      } else if (shape.type === 'CAD::Annotation::Leader' || shape.type === 'Leader') {
        if (shape.anchorX !== undefined && shape.anchorY !== undefined) {
          include(Number(shape.anchorX), Number(shape.anchorY));
          include(Number(shape.landingX), Number(shape.landingY));
        } else {
          const x = Number(shape.x ?? 0);
          const y = Number(shape.y ?? 0);
          const dx = Number(shape.dx ?? 0);
          const dy = Number(shape.dy ?? 0);
          include(x, y);
          include(x + dx, y + dy);
        }
      }
    }
  }

  if (!hasGeometry || maxX <= minX || maxY <= minY) {
    if (hasGeometry && maxX >= minX && maxY >= minY) {
      return {
        minX,
        minY,
        maxX,
        maxY,
        width: maxX - minX,
        height: maxY - minY,
        hasGeometry: true,
      };
    }
    return {
      minX: 0,
      minY: 0,
      maxX: 10,
      maxY: 10,
      width: 10,
      height: 10,
      hasGeometry: false,
    };
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    hasGeometry: true,
  };
}
